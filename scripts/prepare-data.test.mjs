import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import test from 'node:test'

// Exercise the CLI in disposable checkouts. The fake DuckDB records which SQL it ran and can fail
// before writing, so these tests need neither DuckDB nor the private sources. By default there
// are no student groups, as in a checkout before they existed; with them comes the dimensions
// workbook their names are read from, unless `dims` is false.
function fixture(t, { source = true, output = true, duckdb = true, giras = false, dims = giras, girasOutput = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'prepare-data-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const dir of ['scripts', 'data', 'public/data', 'bin']) mkdirSync(join(root, dir), { recursive: true })
  copyFileSync(new URL('./prepare-data.mjs', import.meta.url), join(root, 'scripts/prepare-data.mjs'))
  writeFileSync(join(root, 'scripts/prepare.sql'), 'SELECT 1;')
  writeFileSync(join(root, 'scripts/prepare-giras.sql'), 'SELECT 2;')
  // The rules are tracked, so every checkout has them; the sources are private.
  writeFileSync(join(root, 'data/reglas.json'), 'rules v1')
  writeFileSync(join(root, 'data/reglas-giras.json'), 'group rules v1')
  if (source) writeFileSync(join(root, 'data/proyeccion-pax.parquet'), 'projection v1')
  if (output) writeFileSync(join(root, 'public/data/pax.parquet'), 'committed parquet')
  if (giras) writeFileSync(join(root, 'data/proyeccion-giras.parquet'), 'groups v1')
  if (dims) writeFileSync(join(root, 'data/dimensiones.xlsx'), 'dimensions v1')
  if (girasOutput) writeFileSync(join(root, 'public/data/giras.parquet'), 'committed groups')
  if (duckdb) {
    writeFileSync(join(root, 'bin/duckdb'), `#!/usr/bin/env node
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const [bail, command, read] = process.argv.slice(2)
assert.deepEqual([bail, command], ['-bail', '-c'])
const sql = read.match(/^\\.read \\.\\/scripts\\/(prepare(-giras)?\\.sql)$/)[1]
appendFileSync('calls', sql + '\\n')
if (readFileSync('scripts/' + sql, 'utf8').includes('FAIL')) process.exit(1)
const output = sql === 'prepare.sql' ? 'public/data/pax.parquet' : 'public/data/giras.parquet'
writeFileSync(output, 'generated ' + readFileSync('calls', 'utf8').length)
`, { mode: 0o755 })
  }
  const ran = () => existsSync(join(root, 'calls')) ? readFileSync(join(root, 'calls'), 'utf8').split('\n').filter(Boolean) : []
  return {
    run: (...args) => {
      const result = spawnSync(process.execPath, [join(root, 'scripts/prepare-data.mjs'), ...args], {
        // A different working directory proves paths are resolved from the script.
        cwd: tmpdir(),
        env: { ...process.env, PATH: duckdb ? `${join(root, 'bin')}${delimiter}${process.env.PATH}` : join(root, 'bin') },
        encoding: 'utf8',
      })
      assert.ifError(result.error)
      return result
    },
    path: name => join(root, name),
    read: name => readFileSync(join(root, name), 'utf8'),
    write: (name, content) => writeFileSync(join(root, name), content),
    // The SQL files DuckDB ran, in order, and how many
    ran,
    calls: () => ran().length,
  }
}

test('a checkout without the projection uses existing data without DuckDB', t => {
  const f = fixture(t, { source: false, duckdb: false })
  const result = f.run()
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /freshness cannot be checked/)
  assert.equal(f.read('public/data/pax.parquet'), 'committed parquet')
  assert.equal(existsSync(f.path('data/.prepared.json')), false)
  assert.equal(f.run('--force').status, 1)
})

test('missing projection and Parquet fails instead of building an empty site', t => {
  const f = fixture(t, { source: false, output: false })
  assert.equal(f.run().status, 1)
  assert.equal(f.calls(), 0)
})

test('first preparation runs once; unchanged contents preserve output and its timestamp', t => {
  const f = fixture(t)
  const first = f.run()
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stderr, /Review it and commit it/)
  const before = statSync(f.path('public/data/pax.parquet')).mtimeMs
  utimesSync(f.path('data/proyeccion-pax.parquet'), new Date(), new Date())
  const again = f.run()
  assert.equal(again.status, 0, again.stderr)
  assert.match(again.stdout, /unchanged/)
  assert.equal(f.calls(), 1)
  assert.equal(statSync(f.path('public/data/pax.parquet')).mtimeMs, before)
})

test('changed projection, rules, SQL, replaced output and missing output each trigger preparation', t => {
  const f = fixture(t)
  assert.equal(f.run().status, 0)
  for (const [name, content] of [
    ['data/proyeccion-pax.parquet', 'projection v2'],
    ['data/reglas.json', 'rules v2'],
    ['scripts/prepare.sql', 'SELECT 2;'],
    ['public/data/pax.parquet', 'different checkout data'],
  ]) {
    f.write(name, content)
    const result = f.run()
    assert.equal(result.status, 0, result.stderr)
    assert.ok(result.stderr.includes(`Changed: ${name}`), result.stderr)
  }
  unlinkSync(f.path('public/data/pax.parquet'))
  assert.equal(f.run().status, 0)
  assert.equal(f.calls(), 6)
})

test('force refresh runs even when current, and a broken cache can be rebuilt', t => {
  const f = fixture(t)
  assert.equal(f.run().status, 0)
  assert.equal(f.run('--force').status, 0)
  f.write('data/.prepared.json', '{broken')
  assert.equal(f.run().status, 0)
  assert.equal(f.calls(), 3)
})

test('failed preparation does not update the cache and is retried next time', t => {
  const f = fixture(t)
  assert.equal(f.run().status, 0)
  const cache = f.read('data/.prepared.json')
  const output = f.read('public/data/pax.parquet')
  f.write('scripts/prepare.sql', 'FAIL')
  const failure = f.run()
  assert.equal(failure.status, 1)
  assert.match(failure.stderr, /dev\/build stopped/)
  assert.equal(f.read('data/.prepared.json'), cache)
  assert.equal(f.read('public/data/pax.parquet'), output)
  assert.equal(f.run().status, 1)
  assert.equal(f.calls(), 3)
})

test('a refresh without DuckDB fails with an actionable error', t => {
  const f = fixture(t, { duckdb: false })
  const result = f.run()
  assert.equal(result.status, 1)
  assert.match(result.stderr, /DuckDB is required/)
  assert.equal(existsSync(f.path('data/.prepared.json')), false)
  assert.equal(f.read('public/data/pax.parquet'), 'committed parquet')
})

test('without the student groups or their Parquet, the site builds without them', t => {
  const f = fixture(t)
  const result = f.run()
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /goes without the student groups/)
  assert.equal(existsSync(f.path('public/data/giras.parquet')), false)
  assert.deepEqual(f.ran(), ['prepare.sql'])
})

test('without their source, committed student groups are used as they are', t => {
  const f = fixture(t, { girasOutput: true })
  const result = f.run('--force')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /No data\/proyeccion-giras\.parquet; using existing public\/data\/giras\.parquet/)
  assert.equal(f.read('public/data/giras.parquet'), 'committed groups')
  assert.deepEqual(f.ran(), ['prepare.sql'])
})

test('each Parquet is refreshed from its own inputs only', t => {
  const f = fixture(t, { giras: true })
  assert.equal(f.run().status, 0)
  assert.deepEqual(f.ran(), ['prepare.sql', 'prepare-giras.sql'])
  for (const [name, expected] of [
    ['data/proyeccion-giras.parquet', ['prepare-giras.sql']],
    ['data/dimensiones.xlsx', ['prepare-giras.sql']],
    ['data/reglas-giras.json', ['prepare-giras.sql']],
    ['scripts/prepare-giras.sql', ['prepare-giras.sql']],
    ['public/data/giras.parquet', ['prepare-giras.sql']],
    ['data/proyeccion-pax.parquet', ['prepare.sql']],
    ['data/reglas.json', ['prepare.sql']],
  ]) {
    const before = f.calls()
    f.write(name, `changed ${name}`)
    const result = f.run()
    assert.equal(result.status, 0, result.stderr)
    assert.ok(result.stderr.includes(`Changed: ${name}`), result.stderr)
    assert.deepEqual(f.ran().slice(before), expected, name)
  }
  assert.match(f.run().stdout, /unchanged; using existing public\/data\/giras\.parquet/)
})

test('a cache from before the student groups keeps the passengers current', t => {
  const f = fixture(t, { giras: true })
  assert.equal(f.run().status, 0)
  // That cache held the passengers' hashes alone, at the top level
  f.write('data/.prepared.json', JSON.stringify(JSON.parse(f.read('data/.prepared.json')).pax))
  const result = f.run()
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(f.ran(), ['prepare.sql', 'prepare-giras.sql', 'prepare-giras.sql'])
})

test('failed student groups stop dev/build but keep the passengers prepared', t => {
  const f = fixture(t, { giras: true })
  f.write('scripts/prepare-giras.sql', 'FAIL')
  const failure = f.run()
  assert.equal(failure.status, 1)
  assert.match(failure.stderr, /dev\/build stopped. Fix the student groups/)
  assert.equal(existsSync(f.path('public/data/giras.parquet')), false)
  f.write('scripts/prepare-giras.sql', 'SELECT 3;')
  assert.equal(f.run().status, 0)
  // The passengers ran once: the failure didn't lose their cache
  assert.deepEqual(f.ran(), ['prepare.sql', 'prepare-giras.sql', 'prepare-giras.sql'])
})

test('the student groups stop without the dimensions workbook and say how to add it', t => {
  const f = fixture(t, { giras: true, dims: false })
  const failure = f.run()
  assert.equal(failure.status, 1)
  assert.match(failure.stderr, /Add data\/dimensiones\.xlsx before preparing the student groups\. Link it to the dimensions workbook/)
  // The passengers are prepared; the groups' SQL never ran
  assert.deepEqual(f.ran(), ['prepare.sql'])
  assert.equal(existsSync(f.path('public/data/giras.parquet')), false)
  f.write('data/dimensiones.xlsx', 'dimensions v1')
  assert.equal(f.run().status, 0)
  assert.deepEqual(f.ran(), ['prepare.sql', 'prepare-giras.sql'])
})

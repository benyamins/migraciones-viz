// Refresh each tracked Parquet only when one of its inputs changes. Two files, each with its own
// source, rules and SQL: the passengers (pax.parquet) and the student groups (giras.parquet, which
// also takes the airlines' and airports' names from the dimensions workbook). So new groups, or a
// new rule for them, leave pax.parquet and its "Datos actualizados" time alone.
// The sources and the cache live in the ignored data/ directory, so CI has none and builds with
// the committed Parquet files; the rules beside them are tracked.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const preparations = [
  {
    name: 'pax',
    label: 'passenger projection',
    // Hashed to tell when the Parquet is out of date. Only the source may be absent: without
    // another input, preparing stops and says which.
    inputs: { source: 'data/proyeccion-pax.parquet', rules: 'data/reglas.json', sql: 'scripts/prepare.sql' },
    output: 'public/data/pax.parquet',
    // Every page needs it: without the projection and the Parquet, stop
    required: true,
  },
  {
    name: 'giras',
    label: 'student groups',
    inputs: {
      source: 'data/proyeccion-giras.parquet',
      dims: 'data/dimensiones.xlsx',
      rules: 'data/reglas-giras.json',
      sql: 'scripts/prepare-giras.sql',
    },
    // How to add an input that a checkout doesn't bring, said when it's missing
    setup: {
      dims: 'Link it to the dimensions workbook jac-etl reads (its JAC_ETL_REPORTE_DIMENSIONES_FILE): ln -s <that file> data/dimensiones.xlsx',
    },
    output: 'public/data/giras.parquet',
    // The pages work without it
    required: false,
  },
]
const cachePath = 'data/.prepared.json'

function readOptional(path) {
  try {
    return readFileSync(new URL(path, root))
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
}

function hash(contents) {
  return createHash('sha256').update(contents).digest('hex')
}

function hashInputs(inputs) {
  return Object.fromEntries(Object.entries(inputs).map(([key, path]) => [key, hash(readFileSync(new URL(path, root)))]))
}

/** The hashes of each file's last successful preparation, by name. */
function readCache() {
  let cache
  try {
    cache = JSON.parse(readOptional(cachePath)?.toString() ?? 'null')
  } catch (error) {
    if (error instanceof SyntaxError) return {}
    throw error
  }
  if (!cache || typeof cache !== 'object' || Array.isArray(cache)) return {}
  // Before the student groups, the cache held only the passengers' hashes
  return 'source' in cache ? { pax: cache } : cache
}

/** Prepares one file if it's out of date. Returns its new cache entry, or nothing if it didn't run. */
function prepareOne({ label, inputs, setup, output: outputPath, required }, previous, force) {
  const source = readOptional(inputs.source)
  const output = readOptional(outputPath)

  if (!source) {
    if (output?.length) {
      if (required && force) {
        throw new Error(`Add ${inputs.source} before preparing data; no ${label} is available.`)
      }
      console.warn(`[data] No ${inputs.source}; using existing ${outputPath}. Its freshness cannot be checked.`)
      return
    }
    if (required) {
      throw new Error(`Add ${inputs.source} before preparing data; no ${label} is available.`)
    }
    console.warn(`[data] No ${inputs.source} and no ${outputPath}; the site goes without the ${label}.`)
    return
  }
  // With the source, the rest must be there too (a broken link counts as missing)
  for (const [key, path] of Object.entries(inputs)) {
    if (key !== 'source' && !existsSync(new URL(path, root))) {
      throw new Error(`Add ${path} before preparing the ${label}.${setup?.[key] ? ` ${setup[key]}` : ''}`)
    }
  }

  const current = {
    ...hashInputs(inputs),
    output: output?.length ? hash(output) : null,
  }
  if (!force && current.output && Object.keys(current).every(key => current[key] === previous?.[key])) {
    console.log(`[data] Inputs unchanged; using existing ${outputPath}.`)
    return
  }

  const changed = [...Object.entries(inputs), ['output', outputPath]]
    .filter(([key]) => current[key] !== previous?.[key]).map(([, path]) => path)
  const reason = force ? 'Forced refresh' : !previous ? 'First preparation in this checkout' : `Changed: ${changed.join(', ')}`
  console.warn(`[data] ${reason}. Regenerating ${outputPath}…`)
  mkdirSync(new URL('public/data/', root), { recursive: true })
  // Stop at the first SQL error, before the final COPY can overwrite valid data.
  const result = spawnSync('duckdb', ['-bail', '-c', `.read ./${inputs.sql}`], {
    cwd: fileURLToPath(root),
    stdio: 'inherit',
  })
  if (result.error?.code === 'ENOENT') {
    throw new Error('DuckDB is required to refresh data. Install/activate it with mise, then retry.')
  }
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`Data preparation failed; dev/build stopped. Fix the ${label}, rules or SQL and retry.`)
  }

  const prepared = readOptional(outputPath)
  if (!prepared?.length) throw new Error(`DuckDB did not produce ${outputPath}.`)
  // Do not mark data as current if an input changed while DuckDB was reading it.
  const after = hashInputs(inputs)
  if (Object.keys(inputs).some(key => after[key] !== current[key])) {
    throw new Error('An input changed during preparation; rerun the command.')
  }
  console.warn(`[data] Updated ${outputPath}. Review it and commit it with any rules or SQL changes before publishing.`)
  return { ...current, output: hash(prepared) }
}

function prepare() {
  const args = process.argv.slice(2)
  if (args.some(arg => arg !== '--force')) {
    throw new Error('Usage: pnpm data:prepare [--force]')
  }
  const force = args.includes('--force')
  const cache = readCache()
  for (const preparation of preparations) {
    const entry = prepareOne(preparation, cache[preparation.name], force)
    if (!entry) continue
    cache[preparation.name] = entry
    // Saved after each file, so a failure in the next one doesn't redo this one
    writeFileSync(new URL(cachePath, root), `${JSON.stringify(cache, null, 2)}\n`)
  }
}

try {
  prepare()
} catch (error) {
  console.error(`[data] ${error.message}`)
  process.exitCode = 1
}

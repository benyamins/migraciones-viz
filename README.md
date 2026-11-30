# Capacidad Nuevo Pudahuel

Projected passengers, booths, Aduanas y SAG channels and pórticos, and AVSEC machines at Nuevo
Pudahuel.
Published on GitHub Pages at https://jac-mtt.github.io/dashboard-capacidad-amb/ (repo
`jac-mtt/dashboard-capacidad-amb`). The test site, https://migraciones.rosebush.garden/ (repo
`benyamins/migraciones-viz`), runs the same code: push there first.

## Pages

| Page | URL | Shows |
|---|---|---|
| Pasajeros | `/` | Passengers per hour for one month: cards with the three busiest days and the three busiest 60 minutes, and a day × hour heatmap with each day's total and hora punta (its busiest 60 minutes). On the current month the cards count from today, without today's 60 minutes that have begun; on other months, the whole month |
| PDI | `/pdi` | Projected booths (NPU/PDI) and proposed capacity every 10 minutes, with the passengers |
| Aduanas y SAG | `/aduanas-sag` | Open SC and K9 channels and pórticos every 10 minutes, with the arriving passengers |
| AVSEC | `/avsec` | AVSEC machines every 10 minutes, with the departing passengers |

The filters stay in the URL, so links can open a given view: `/?mes=2026-10&proceso=salida`,
`/pdi?fecha=2026-10-17&proceso=llegada`, `/aduanas-sag?fecha=2026-10-17`, `/avsec?fecha=2026-10-17`.

The links between pages (the header's, and the cards at the bottom of Pasajeros) carry the day on
screen (`?fecha=`): PDI, Aduanas y SAG and AVSEC open on that day, and Pasajeros on its month
(`/?fecha=2026-10-17`). Changing the month on Pasajeros moves the day to that month's first day,
or to today in the current month. On today the links carry no date, so each page opens on its own
default, as on a first visit. The "Hoy" button, after the date's or month's arrows, goes back to today.
The filters aren't stored in the browser: each page's URL holds its state (`src/composables/selectedDay.ts`).

Each page is its own HTML file (`index.html`, `pdi.html`, `aduanas-sag.html`, `avsec.html`).
Names, links and descriptions live in `src/site.ts`.

## Requirements

Use `mise` for deps.

## Installation & Publishing

To publish follow the next steps.

```
mise use -g duckdb node pnpm
```
1. install dependencies
```bash
pnpm install
```

2. place the passenger projection at `data/proyeccion-pax.parquet` (kept out of git).
   `pnpm dev` and `pnpm build` prepare the data automatically before starting.

3. test the project
```bash
pnpm dev
```

4. build the project
```bash
pnpm build
```

5. push `main` to the test repo, and check the test site, https://migraciones.rosebush.garden/
```bash
git push origin main
```

6. publish it: push `main` to the official repo
```bash
git push jac main
```

Each push starts that repo's GitHub workflow, which builds and publishes its site in about a
minute. `origin` is the test repo, so a plain `git push` never publishes. Add the `jac` remote
once per clone:
```bash
git remote add jac https://github.com/jac-mtt/dashboard-capacidad-amb.git
```

## Analytics

The official site sends its visits to Google Analytics (GA4): property "Capacidad Nuevo Pudahuel"
in the "JAC-Data Analytics" account, web stream `capacity-amb-site`, measurement ID
`G-VDFNKX9E0S`. `src/analytics.ts` loads Google's tag (gtag.js, from Google's servers; no npm
package) only on `jac-mtt.github.io`, so the test site and `pnpm dev` send nothing.

What GA counts is set in the stream, not in the code: Admin → Data streams → `capacity-amb-site`
→ Enhanced measurement. Keep "Page changes based on browser history events" unticked in its page
views: the pages write their filters into the URL, and each change could count as one more view.
So a view is a page opened, and its URL has the filters it opened with.

GA sets its cookies (`_ga`, `_ga_VDFNKX9E0S`); GA4 doesn't keep IP addresses. Visits show in
Reports → Realtime within seconds, and in the other reports after a day or two. Ad blockers hide
some visits.

## Survey

Every page invites people to answer the dashboard's survey, in Google Forms, from two places:

- A banner at the top, during the pilot (`src/components/SurveyBanner.vue`). Closing it, or
  opening the survey from it, hides it for good in that browser: `localStorage` keeps the survey's
  link under `survey-banner-closed`, so a new link in `SURVEY` shows the banner to everyone again.
  When the pilot ends, remove `<SurveyBanner>` from `src/components/AppLayout.vue`.
- The footer, "Ayúdanos a mejorar el tablero" (`src/components/AppFooter.vue`), which stays.

Both open the survey in a new tab. Its link is `SURVEY` in `src/site.ts`. If Enhanced
measurement's outbound clicks are on (GA's default), GA counts clicks on them, and the click's
Link ID says which one: `encuesta-aviso` (the banner) or `encuesta-pie` (the footer).

`scripts/survey-form.gs`, a Google Apps Script, builds the form: five questions, about a minute.
Its first comment says how to run it and how to score the answers. To change the questions, edit
the script and run it again: it replaces the form's questions, and stops if the form already has
responses.

## Data

`scripts/prepare.sql` reads two inputs and writes `public/data/pax.parquet` (in git: the GitHub
workflow only builds):

- `data/proyeccion-pax.parquet` (kept out of git): passengers and booths per 10-minute segment and
  process. The script reads its columns `dt_segmento`, `tipo`, `pax`, `pdi_npu` and
  `cap_aplanada`, and ignores the rest.
- `data/reglas.json` (in git): the rules that give the channels, pórticos and AVSEC machines for
  a number of passengers.

`data/reglas.json` has three lists of ranges of passengers, from the fewest passengers up, with
each range an object on its own line:

| List | Passengers | Values of each range |
|---|---|---|
| `capacidad_aduanas_sag` | arriving in 60 minutes | `sc_channels`, `k9_channels` |
| `porticos` | arriving in 60 minutes | `porticos` |
| `avsec` | leaving in 10 minutes | `maquinas` |

```json
"avsec": [
  {"pax_min": 0, "pax_max": 100, "maquinas": 2},
  {"pax_min": 101, "pax_max": 170, "maquinas": 4},
  {"pax_min": 171, "pax_max": 210, "maquinas": 5},
  {"pax_min": 211, "pax_max": null, "maquinas": 6}
]
```

`pax_min` and `pax_max` are whole numbers, and both belong to the range. The first range starts
at 0, each next one at the `pax_max` before it + 1, and the last has `"pax_max": null` (no
maximum). The open channels are always SC + K9, so the file doesn't repeat them: the script adds
them up (`channels_open`, which the Aduanas y SAG chart uses for the top of its axis).

For each clock hour, the script takes the busiest 60 minutes of arrivals that spend at least 30
minutes inside that hour, and gives the hour the channels and the pórticos of that number's
ranges. It stores `sc_channels`, `k9_channels`, `porticos` and `sag_desde_min` (where those 60
minutes start, in minutes from the start of the hour) on each arrival row, and both lists of rules
in the file's metadata.

The AVSEC page gives each 10-minute segment of departures the machines of the range its
passengers fall in (rounded to a whole number), and its table shows each hour's maximum. The
script checks the `avsec` list and stores its rules in the file's metadata, but no column: each
segment's machines follow from its own passengers, so the page works them out
(`src/data/avsec.ts`) and the file stays 2.5 KB smaller.

If a list breaks these rules (a gap or overlap between ranges, a missing value, a number below 0
or with decimals), the script stops with a message that names the list and the range's place in
it, such as `data/reglas.json, avsec range 2: pax_min must be 101 (1 above the pax_max before it)`,
and the data file stays as it was.

To change the data or the rules: replace the projection or edit `data/reglas.json`, run
`pnpm dev`, check the pages, and commit `public/data/pax.parquet` (and `data/reglas.json`, if it
changed) before pushing. No code changes are needed.

`pnpm dev` and `pnpm build` run `scripts/prepare-data.mjs` first. It compares SHA-256 hashes of
the projection, the rules, the SQL and the Parquet with the last successful preparation, cached in
`data/.prepared.json` (also kept out of git). It regenerates on the first run with a projection,
when an input changes, or when the Parquet is missing or has changed outside the script. A
terminal notice says why it is regenerating and reminds you to review and commit the result.
Unchanged files are reused, so restarting dev or building does not rewrite the file or its
"Datos actualizados" timestamp. The check runs at startup; after changing an input with dev
already running, restart `pnpm dev`.

If the projection is absent (as in GitHub Actions or a code-only checkout), the commands use the
existing Parquet with a warning that its freshness cannot be checked. So changing the rules needs
the projection too: without it, the Parquet keeps the rules it was made with. If the projection
and the Parquet are both missing, or if preparation fails, dev/build stops. DuckDB is needed only when regenerating;
it runs with `-bail` so validation errors stop before the final write.

To prepare without starting dev, or to force a refresh:
```bash
pnpm data:prepare
pnpm data:prepare --force
```
The original `duckdb -bail -c ".read ./scripts/prepare.sql"` also works, but does not update the
cache, so the next dev/build prepares once more. Use `data:prepare` for the cached path; a
package script named `prepare` would also run during dependency installation.

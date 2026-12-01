# Capacidad Nuevo Pudahuel

Projected passengers, booths, Aduanas y SAG channels and pórticos, and AVSEC machines at Nuevo
Pudahuel.
Published on GitHub Pages at https://jac-mtt.github.io/dashboard-capacidad-amb/ (repo
`jac-mtt/dashboard-capacidad-amb`). The test site, https://migraciones.rosebush.garden/ (repo
`benyamins/migraciones-viz`), runs the same code: push there first.

## Pages

| Page | URL | Shows |
|---|---|---|
| Pasajeros | `/` | Passengers per hour for one month: cards with the three busiest days and the three busiest 60 minutes, and a day × hour heatmap with each day's total and hora punta (its busiest 60 minutes). On the current month the cards count from today, without today's 60 minutes that have begun; on other months, the whole month. On Emigración, a card with the student groups' flights (giras de estudio) and a plane on the hours in which groups present |
| PDI | `/pdi` | Projected booths (NPU/PDI) and proposed capacity every 10 minutes, with the passengers. On Emigración, the student groups' flights above the chart and in the hourly table. On both pages, a plane on the Emigración tab marks a day (a month on Pasajeros) with groups |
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

2. place the passenger projection at `data/proyeccion-pax.parquet` and, if you have them, the
   student groups at `data/proyeccion-giras.parquet` (both kept out of git). With the groups, link
   the dimensions workbook that jac-etl reads (its `JAC_ETL_REPORTE_DIMENSIONES_FILE`) at
   `data/dimensiones.xlsx`, once: `ln -s <that file> data/dimensiones.xlsx`.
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

To change the data or the rules: replace the projection or the student groups, or edit
`data/reglas.json` or `data/reglas-giras.json`, run `pnpm dev`, check the pages, and commit the
Parquet files that changed in `public/data/` (and the rules, if they changed) before pushing. No
code changes are needed.

`pnpm dev` and `pnpm build` run `scripts/prepare-data.mjs` first. It prepares each Parquet on its
own: `pax.parquet` from the projection, `data/reglas.json` and `prepare.sql`, and `giras.parquet`
from the student groups, the dimensions workbook, `data/reglas-giras.json` and `prepare-giras.sql`.
For each one, it
compares SHA-256 hashes of those inputs and of the Parquet with its last successful preparation,
cached in `data/.prepared.json` (also kept out of git). It regenerates on the first run with a
source, when an input changes, or when the Parquet is missing or has changed outside the script.
So the groups and their rule never rewrite `pax.parquet` or its "Datos actualizados" time, and
the projection and its rules never rewrite `giras.parquet`. A terminal notice says why it is
regenerating and reminds you to review and commit the result.
Unchanged files are reused, so restarting dev or building does not rewrite the file or its
"Datos actualizados" timestamp. The check runs at startup; after changing an input with dev
already running, restart `pnpm dev`.

If the projection is absent (as in GitHub Actions or a code-only checkout), the commands use the
existing Parquet with a warning that its freshness cannot be checked. So changing the rules needs
the projection too: without it, the Parquet keeps the rules it was made with. If the projection
and the Parquet are both missing, or if preparation fails, dev/build stops. DuckDB is needed only when regenerating;
it runs with `-bail` so validation errors stop before the final write. The student groups work
the same way, except that without them and without `giras.parquet`, dev/build go on: the site
works without the groups.

To prepare without starting dev, or to force a refresh:
```bash
pnpm data:prepare
pnpm data:prepare --force
```
The original `duckdb -bail -c ".read ./scripts/prepare.sql"` also works (and `prepare-giras.sql`
for the groups), but does not update the cache, so the next dev/build prepares once more. Use
`data:prepare` for the cached path; a package script named `prepare` would also run during
dependency installation.

### Student groups

`scripts/prepare-giras.sql` writes `public/data/giras.parquet` (in git), the flights of student
groups (giras de estudio) that leave Nuevo Pudahuel, from three inputs:

- `data/proyeccion-giras.parquet` (kept out of git), which jac-etl writes from the lists of
  groups: one row per group's flight. The script reads its columns `fecha_vuelo`, `std_local`
  (local time, null while the STD is pending), `aerolinea` and `aeropuerto_destino` (ICAO codes),
  `numero_vuelo` (text: it can carry letters) and `student_pax`, and ignores the rest. jac-etl
  keeps only the codes, checking each new list against the dimensions workbook.
- `data/dimensiones.xlsx` (kept out of git), a link to that workbook: the airlines' IATA codes and
  names (sheet `dim_aerolinea`, `iata` and `nombre`) and the destinations' IATA codes and cities
  (`dim_aeropuerto`, `iata` and `ciudad`), by ICAO code (`oaci`). Each code's current row
  (`vigente_hasta` empty), or its latest if a later edit closed it, so the flights stored before
  keep a name. Read on every preparation, so an edit to the workbook reaches every flight, old
  ones too.
- `data/reglas-giras.json` (in git): `presentacion_horas_antes_std`, how many hours before its STD
  a group presents at the airport. Above 0 and below 24, in whole minutes (such as 3 or 2.5). A
  file apart from `data/reglas.json`, so changing it leaves `pax.parquet` alone.

The script leaves out the flights to Chilean airports, whose ICAO codes start with `SC` (such as
`SCIP`, Isla de Pascua): their groups don't go through PDI or the international terminal. A flight
without a destination stays. It adds `dt_presentacion`, the STD minus those hours, as local
wall-clock time like `dt_segmento`: on the day before for an early STD, and null while the STD is
pending. Beside each code, it adds the workbook's names (`aerolinea_iata`, `aerolinea_nombre`,
`destino_iata`, `destino_ciudad`). It doesn't publish `agencia`: whether the agencies can be
public isn't settled, and this repo and its site are public. The file's metadata holds the hours
and when jac-etl last changed the flights, copied from its file ("Giras actualizadas" on the
site), not when the script ran: a new rule or a new copy of the workbook doesn't make the groups
newer, and the same flights, rule and names give the same file, byte for byte, so nothing to
commit.

It stops with a message if a row has no `fecha_vuelo`, a `student_pax` that isn't above 0, or an
airline or destination that isn't an ICAO code: an IATA code such as `IPC` would let a domestic
flight through. Also if a flight the site shows has an airline or destination missing from the
workbook, with two current rows there, or without a name or city, and if jac-etl's file doesn't
say when it changed. When it runs, it prints how many flights and students the file holds, how
many STDs are pending and how many domestic flights it left out.

`loadGiras()` in `src/data/load.ts` reads the file. PDI shows it on Emigración
(`src/components/GirasStrip.vue`), between the chart's legend and the chart:

- A strip as long as the x axis, from 00:00 to 24:00, with a block for each hour in which groups
  present at the airport, under the chart's hour: a plane and the number of flights. A flight goes
  by its presentation time, not its STD: the chart's passengers are those presenting at the
  control, and a group leaving at 15:30 has gone through emigración by then. So a flight at 01:30
  is on the day before, at 22:30. The chart says where its axis runs after each draw
  (`EChart.vue`'s `drawn` event), so the blocks follow it when the axes' labels or the width change.
- Left of the blocks, a legend for their two lines, "Vuelos" and "Hora", in the column of the y
  axis' labels. The chart starts its axis 44px in to leave room for it (`GUTTER` in
  `CapacityChart.vue`, with `grid.outerBounds`), on both processes and every day, so the plot
  keeps its size and place when the process or the day changes.
- A block must be wide enough to tap: 40px with a finger, 28px with a mouse (a 24px button, WCAG's
  minimum, so a 1280px laptop keeps blocks of one hour). Where an hour is narrower, a block takes
  2, 3, 4 or 6 hours, from 00:00, as the axis' labels do (4 on a phone).
- A block opens its flights, and "Ver lista" all the day's, including those whose STD is pending
  ("sin hora"), in a popover that a click, a tap or Enter opens and Escape closes
  (`GirasPopover.vue`): presentation and STD, the flight with its number once (`SKU / H2 630`),
  the airline, the destination, and the students. The flights without a time come last, under
  "Hora por confirmar" on a pale gray band. Not a tooltip: USWDS keeps those for short text that
  isn't needed, and phones have no hover.
- Above it, the day's flights and students, or "Ninguna en la planilla para este día", with the
  flights whose STD is pending in bold ("2 sin hora"; USWDS: font weight, not a tag). In the
  table view on phones and tablets, the same line and "Ver lista", without the blocks.
- The hourly table ("Resumen por hora", `HourlyTable.vue`) gets a "Giras" column on a day with
  groups that have a time: the hour's flights on a button like the blocks, which opens the same
  list. It's the chart's text equivalent, and on phones, whose blocks take 4 hours, the only view
  hour by hour. The button is 24px tall, so rows keep their height; the whole cell takes the tap.
- PDI opens on Inmigración, so on a day with groups the Emigración tab shows a plane, on both
  processes, with the browser's tooltip "Giras de estudio en este día" (its `title`, which USWDS
  tooltips build on; it covers the whole tab; `GirasTabMark.vue`). Screen readers get that text
  in the tab's name; phones show the plane alone.

Pasajeros shows them on Emigración too (`MonthlyView.vue`), counting each flight on the day its
group presents, or on its own day while its STD is pending (`summarizeGiras` in
`src/data/giras.ts`):

- A card between the other two (from xl; after them on narrower screens), counted like them, from
  today on the current month: the flights, the students and days, the day with the most flights
  (a link to it on PDI) and how many STDs are pending ("Hora por confirmar").
- On the heatmap, a plane on a small badge over the corner of each hour in which groups present,
  raised over the gaps so it covers no digit. The tooltip adds how many flights and students;
  screen readers get the flights in the cell. A note under the heatmap explains the badge.
- The Emigración tab shows a plane in a month with groups ("Giras de estudio en este mes").

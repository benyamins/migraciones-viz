# Capacidad Nuevo Pudahuel

Projected passengers, booths, Aduanas y SAG channels and pórticos, and AVSEC machines at Nuevo
Pudahuel. The official site is https://jac-mtt.github.io/dashboard-capacidad-amb/ (repo
`jac-mtt/dashboard-capacidad-amb`). The test site, https://migraciones.rosebush.garden/ (repo
`benyamins/migraciones-viz`), runs the same code: push there first.

## Pages

| Page | URL | Shows |
|---|---|---|
| Pasajeros | `/` | Passengers per hour for a month: the busiest days and hours, and a day × hour heatmap |
| PDI | `/pdi` | Projected booths (NPU/PDI) and proposed capacity every 10 minutes, with the passengers |
| Aduanas y SAG | `/aduanas-sag` | Open SC and K9 channels and pórticos every 10 minutes, with arriving passengers |
| AVSEC | `/avsec` | AVSEC machines every 10 minutes and a flattened model by hour, with departing passengers |

Each page is its own HTML file (`index.html`, `pdi.html`...), with its name and link in
`src/site.ts`. The filters live in the URL, so a link opens a given view, such as
`/pdi?fecha=2026-10-17&proceso=llegada` or `/?mes=2026-10&proceso=salida`.

## Setup and publishing

```bash
mise use -g duckdb node pnpm
pnpm install
git remote add jac https://github.com/jac-mtt/dashboard-capacidad-amb.git  # once per clone
```

1. Put the passenger projection at `data/proyeccion-pax.parquet` and, if you have them, the
   student groups at `data/proyeccion-giras.parquet`. With the groups, link the dimensions
   workbook that jac-etl reads (its `JAC_ETL_REPORTE_DIMENSIONES_FILE`):
   `ln -s <that file> data/dimensiones.xlsx`. Of `data/`, only the rules are in git.
2. Run `pnpm dev` to check the pages, or `pnpm build`. Both prepare the data first (see
   [Data](#data)).
3. Commit what changed in `public/data/` (and the rules, if they changed), then push to the test
   repo and check the test site: `git push origin main`.
4. Publish: `git push jac main`.

Each push runs that repo's GitHub workflow, which builds and publishes its site in about a minute.
The workflow has no `data/`, so it builds with the committed Parquet files.

## Analytics

Only the official site loads Google Analytics (GA4, measurement ID `G-VDFNKX9E0S`, in
`src/analytics.ts`). The test site and `pnpm dev` send nothing. In the web stream's Enhanced
measurement, keep "Page changes based on browser history events" off: the filters change the URL,
and each change would count as a view.

## Data

`scripts/prepare-data.mjs` regenerates each Parquet in `public/data/` when one of its inputs
changes, comparing hashes with `data/.prepared.json`. `pnpm dev` and `pnpm build` run it first;
`pnpm data:prepare [--force]` runs it alone, and `pnpm test:data` tests it. It stops on an error in
the data or the rules, before writing. Without a source (as in the workflow), it uses the committed
Parquet as it is, so changing the rules needs the source too.

| File | Inputs | SQL |
|---|---|---|
| `pax.parquet` | `data/proyeccion-pax.parquet`, `data/reglas.json` | `scripts/prepare.sql` |
| `giras.parquet` | `data/proyeccion-giras.parquet`, `data/dimensiones.xlsx`, `data/reglas-giras.json` | `scripts/prepare-giras.sql` |

### Rules

`data/reglas.json` has three lists of passenger ranges, from the fewest passengers up:

| List | Passengers | Values |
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

Both ends belong to a range. The first starts at 0, each next one at the `pax_max` before it + 1,
and the last has `"pax_max": null`. If a list breaks these, preparing stops and names the list and
the range. Each clock hour gets the channels and pórticos of the busiest 60 minutes of arrivals
that overlap it by at least 30 minutes.

The AVSEC page gives each 10-minute segment the machines of its passengers' range, and proposes a
flattened model, as PDI's (`src/data/avsec.ts`): each hour gets the machines for the P75 of its
10-minute passengers, and more machines than the first range's open for 2 hours at least (a
shorter block stays at the first range's). They then change on the hour only, in about 3 blocks
a day instead of 16.

### Student groups

jac-etl writes `data/proyeccion-giras.parquet` from the lists of groups (giras de estudio), with
the airlines and destinations as ICAO codes. `prepare-giras.sql`:

- leaves out the flights to Chilean airports (ICAO `SC…`), whose groups don't go through PDI;
- adds `dt_presentacion`, the STD minus `presentacion_horas_antes_std` hours
  (`data/reglas-giras.json`, apart from `reglas.json` so it never rewrites `pax.parquet`);
- adds the IATA codes and names from the dimensions workbook (`dim_aerolinea` and
  `dim_aeropuerto`, by `oaci`: each code's current row, or its latest), read on every run;
- leaves out `agencia`, as whether the agencies can be public isn't settled;
- keeps jac-etl's `actualizado` ("Giras actualizadas"), so the same groups give the same file.

The site places each flight at its presentation hour, not its STD, as the chart's passengers are
those presenting at the control. PDI shows the groups on Emigración, above the chart and in the
hourly table; Pasajeros, in a card and on the heatmap. A plane on the Emigración tab marks a day
(on Pasajeros, a month) with groups.

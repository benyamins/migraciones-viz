# Data improvements to do

## Trim the passenger projection to the columns in use

`data/proyeccion-pax.parquet`, written by the projection build (outside this repo), has 15
columns. `scripts/prepare.sql` reads 5 of them, and 9 of the other 10 can go: they repeat
`dt_segmento` or `tipo`, or are steps of the capacity calculation that the site doesn't show.

Keep `archivo` although the script doesn't read it: it names the workbook each row came from, so
any month can be traced back to its source.

| Column | Keep? | What it holds |
|---|---|---|
| `dt_segmento` | Keep | Start of the 10-minute segment, local wall-clock time without a time zone |
| `tipo` | Keep | `llegada` or `salida` |
| `pax` | Keep | Projected passengers in the segment |
| `pdi_npu` | Keep | Projected booths (NPU/PDI) |
| `cap_aplanada` | Keep | Proposed capacity |
| `archivo` | Keep, for tracing | The workbook the row came from |
| `proceso` | Drop | `tipo` by another name: `Inmigración Caseta` is `llegada`, `Emigración Caseta` is `salida` |
| `date` | Drop | The date of `dt_segmento` |
| `hour`, `minute` | Drop | The hour and minute of `dt_segmento` |
| `time_block` | Drop | The hour of `dt_segmento` as a time (`07:00:00` from 07:00 to 07:50) |
| `weekday` | Drop | The day of the week of `dt_segmento`, from 1 (Monday) to 7 (Sunday) |
| `tipo_dia` | Drop | `Día hábil` (Monday to Friday), `Sábado` or `Domingo`, from `weekday` |
| `cap_percentil_75` | Drop | A second capacity figure, different from `cap_aplanada` in about a third of the rows; the site shows only `cap_aplanada` |
| `minutos_nivel` | Drop | Minutes since `cap_aplanada` last changed, from 0 at midnight and at each change |

Checked against the February to December 2026 data (51,840 rows).

The gain is clarity, not size: the file then holds what the dashboard depends on, and no copies
that could disagree with `dt_segmento` or `tipo`. It shrinks only from 325 KB to about 311 KB,
since the repeated columns compress well.

- [x] In the projection build, write only the six columns marked Keep, with the same names and
      types: `dt_segmento` TIMESTAMP, `tipo` VARCHAR, `pax` DOUBLE, `pdi_npu` and
      `cap_aplanada` INTEGER, `archivo` VARCHAR.
- [x] In `scripts/prepare.sql`, update the comment above `read_parquet`, which names some of the
      dropped columns. Nothing else changes: the script picks its columns by name.
- [x] Run `pnpm data:prepare` and check that `public/data/pax.parquet` keeps the same rows; only
      its "Datos actualizados" time changes.

Done on 2026-11-30: 311,731 bytes, the same 51,840 rows in the six columns. From the old and the
new file, `scripts/prepare.sql` writes the same `public/data/pax.parquet`. It differs from the one
committed before in 61 rows, by 0.1 passengers: DuckDB 2.0.1 rounds a `pax` such as 109.35 (stored
as 109.3499…) to 109.3, where the DuckDB that built the previous file gave 109.4.

-- Writes public/data/pax.parquet from two inputs: the passengers and booths per 10-minute
-- segment (data/proyeccion-pax.parquet) and the rules (data/reglas.json).

CREATE TEMP TABLE viz_data AS
SELECT
    -- Local wall-clock time, without a time zone (src/data/load.ts reads it as-is)
    dt_segmento::TIMESTAMP AS dt_segmento
    ,tipo
    -- One decimal as DECIMAL: stored as a small integer (pax × 10) instead of an 8-byte DOUBLE
    ,ROUND(pax::DOUBLE, 1)::DECIMAL(9, 1) AS pax
    ,pdi_npu::INTEGER AS pdi_npu
    ,cap_aplanada::INTEGER AS cap_aplanada
-- Its other columns (proceso, tipo_dia, date, minutos_nivel, archivo…) aren't needed
FROM read_parquet('data/proyeccion-pax.parquet')
;

-- ---------------------------------------------------------------------------------------------
-- The rules, in data/reglas.json: three lists, each with one object per range of passengers.
-- - capacidad_aduanas_sag and porticos: the Aduanas y SAG channels and pórticos for the
--   passengers who arrive in 60 minutes. This script applies them (steps 3 to 5).
-- - avsec: the AVSEC machines for the passengers who leave in 10 minutes. The page applies them
--   (src/data/avsec.ts): each segment's machines follow from its own passengers, which the file
--   already has, so a column would only add size (about 2.5 KB).
-- No number from the rules is written here or in the site's code: to change them, edit
-- data/reglas.json, run this script and push.
-- ---------------------------------------------------------------------------------------------

-- 1. Read the rules with fixed types: a missing list, a missing value or a misspelled key reads
--    as NULL, and step 2 names it. Numbers are read as DOUBLE so that step 2 also catches
--    decimals. `rango` is each range's place in its list, from 1, for the error messages.
CREATE TEMP TABLE reglas_json AS
FROM read_json(
    'data/reglas.json',
    columns = {
        capacidad_aduanas_sag: 'STRUCT(pax_min DOUBLE, pax_max DOUBLE, sc_channels DOUBLE, k9_channels DOUBLE)[]',
        porticos: 'STRUCT(pax_min DOUBLE, pax_max DOUBLE, porticos DOUBLE)[]',
        avsec: 'STRUCT(pax_min DOUBLE, pax_max DOUBLE, maquinas DOUBLE)[]'
    }
);

CREATE TEMP TABLE sag_json AS
SELECT
    unnest(generate_series(1, len(capacidad_aduanas_sag))) AS rango
    ,unnest(capacidad_aduanas_sag, recursive := true)
FROM reglas_json
;

CREATE TEMP TABLE porticos_json AS
SELECT
    unnest(generate_series(1, len(porticos))) AS rango
    ,unnest(porticos, recursive := true)
FROM reglas_json
;

CREATE TEMP TABLE avsec_json AS
SELECT
    unnest(generate_series(1, len(avsec))) AS rango
    ,unnest(avsec, recursive := true)
FROM reglas_json
;

-- 2. Stop with a clear message if a list breaks a rule, so bad rules never reach the site.
--    Together these mean that every number of passengers falls in exactly one range of each
--    list. All three lists get the same checks: `valores` holds the numbers a range gives.
CREATE TEMP TABLE rangos AS
SELECT
    'capacidad_aduanas_sag' AS lista
    ,rango
    ,pax_min
    ,pax_max
    ,[sc_channels, k9_channels] AS valores
FROM sag_json
UNION ALL
SELECT 'porticos', rango, pax_min, pax_max, [porticos]
FROM porticos_json
UNION ALL
SELECT 'avsec', rango, pax_min, pax_max, [maquinas]
FROM avsec_json
;

SET VARIABLE reglas_problemas = (
    WITH ordenadas AS (
        SELECT
            *
            ,row_number() OVER (PARTITION BY lista ORDER BY pax_min) AS n
            ,count(*) OVER (PARTITION BY lista) AS total
            ,lag(pax_max) OVER (PARTITION BY lista ORDER BY pax_min) AS max_anterior
        FROM rangos
    )
    SELECT string_agg(problema, '; ' ORDER BY lista, rango)
    FROM (
        SELECT lista, 0 AS rango, format('data/reglas.json: {} is missing or has no ranges', lista) AS problema
        FROM (VALUES ('capacidad_aduanas_sag'), ('porticos'), ('avsec')) listas (lista)
        WHERE lista NOT IN (SELECT lista FROM rangos)
        UNION ALL
        SELECT lista, rango, format('data/reglas.json, {} range {}: {}', lista, rango, problema)
        FROM ordenadas,
        LATERAL (
            SELECT 'a missing or null value (only the last range''s pax_max is null)' AS problema
            WHERE pax_min IS NULL OR len(list_filter(valores, lambda x: x IS NULL)) > 0
                OR (pax_max IS NULL AND n < total)
            UNION ALL
            SELECT 'the last range''s pax_max must be null'
            WHERE n = total AND pax_max IS NOT NULL
            UNION ALL
            SELECT 'a number below 0 or with decimals'
            WHERE len(list_filter([pax_min, pax_max] || valores, lambda x: x < 0 OR x <> round(x))) > 0
            UNION ALL
            SELECT 'the first range must start at 0'
            WHERE n = 1 AND pax_min <> 0
            UNION ALL
            SELECT format('pax_min must be {:g} (1 above the pax_max before it)', max_anterior + 1)
            WHERE n > 1 AND pax_min <> max_anterior + 1
            UNION ALL
            SELECT 'pax_max is below pax_min'
            WHERE pax_max < pax_min
        )
    )
);
SET VARIABLE reglas_ok = (
    SELECT CASE
        WHEN getvariable('reglas_problemas') IS NOT NULL
        THEN error(getvariable('reglas_problemas'))
        ELSE true
    END
);

CREATE TEMP TABLE sag_reglas AS
SELECT
    pax_min::INTEGER AS pax_min
    ,pax_max::INTEGER AS pax_max
    -- Always SC + K9, so the JSON doesn't repeat it. The page takes the top of its axis from it.
    ,(sc_channels + k9_channels)::INTEGER AS channels_open
    ,sc_channels::INTEGER AS sc_channels
    ,k9_channels::INTEGER AS k9_channels
FROM sag_json
;

CREATE TEMP TABLE porticos_reglas AS
SELECT
    pax_min::INTEGER AS pax_min
    ,pax_max::INTEGER AS pax_max
    ,porticos::INTEGER AS porticos
FROM porticos_json
;

CREATE TEMP TABLE avsec_reglas AS
SELECT
    pax_min::INTEGER AS pax_min
    ,pax_max::INTEGER AS pax_max
    ,maquinas::INTEGER AS maquinas
FROM avsec_json
;

-- 3. Every 60-minute window of arrivals inside a day: six 10-minute segments added up.
--    It adds the DECIMAL column, so the sums are exact. Windows that would end after midnight
--    have fewer than six segments and are left out.
CREATE TEMP TABLE sag_ventanas AS
SELECT dia, inicio, pax_60
FROM (
    SELECT
        dt_segmento::DATE AS dia
        ,dt_segmento AS inicio
        ,sum(pax) OVER seis AS pax_60
        ,count(*) OVER seis AS segmentos
    FROM viz_data
    WHERE tipo = 'llegada'
    WINDOW seis AS (
        PARTITION BY dt_segmento::DATE
        ORDER BY dt_segmento
        RANGE BETWEEN CURRENT ROW AND INTERVAL 50 MINUTE FOLLOWING
    )
)
WHERE segmentos = 6
;

-- 4. For each clock hour, the busiest window that spends at least 30 minutes inside it: those
--    that start from 30 minutes before the hour to 30 minutes after it, in the same day.
--    On a tie, the earliest. Its passengers are rounded to a whole number, like the rules.
CREATE TEMP TABLE sag_horas AS
SELECT hora, inicio, ROUND(pax_60)::INTEGER AS pax_60
FROM (
    SELECT
        h.hora
        ,v.inicio
        ,v.pax_60
        ,row_number() OVER (PARTITION BY h.hora ORDER BY v.pax_60 DESC, v.inicio) AS puesto
    FROM (SELECT DISTINCT date_trunc('hour', dt_segmento) AS hora FROM viz_data WHERE tipo = 'llegada') h
    JOIN sag_ventanas v
        ON v.dia = h.hora::DATE
        AND v.inicio BETWEEN h.hora - INTERVAL 30 MINUTE AND h.hora + INTERVAL 30 MINUTE
)
WHERE puesto = 1
;

-- 5. Each hour's range in each list: the same passengers set the channels and the pórticos
CREATE TEMP TABLE sag_por_hora AS
SELECT h.hora, h.inicio, r.sc_channels, r.k9_channels, p.porticos
FROM sag_horas h
JOIN sag_reglas r
    ON h.pax_60 >= r.pax_min
    AND (r.pax_max IS NULL OR h.pax_60 <= r.pax_max)
JOIN porticos_reglas p
    ON h.pax_60 >= p.pax_min
    AND (p.pax_max IS NULL OR h.pax_60 <= p.pax_max)
;
-- Only data with negative passengers can fail this, after the checks in step 2
SET VARIABLE sag_horas_ok = (
    SELECT CASE
        WHEN count(*) FILTER (WHERE c.hora IS NULL) > 0
        THEN error(format('{} arrival hours have no range in capacidad_aduanas_sag or porticos, the first at {}',
            count(*) FILTER (WHERE c.hora IS NULL), min(h.hora) FILTER (WHERE c.hora IS NULL)))
        ELSE true
    END
    FROM (SELECT DISTINCT date_trunc('hour', dt_segmento) AS hora FROM viz_data WHERE tipo = 'llegada') h
    LEFT JOIN sag_por_hora c USING (hora)
);

-- 6. The three sets of rules, as JSON. They record which rules made this file, and the pages
--    take the top of each chart's left axis from them. The AVSEC page also applies its rules.
SET VARIABLE sag_reglas = (SELECT to_json(list(r ORDER BY pax_min))::VARCHAR FROM sag_reglas r);
SET VARIABLE porticos_reglas = (SELECT to_json(list(r ORDER BY pax_min))::VARCHAR FROM porticos_reglas r);
SET VARIABLE avsec_reglas = (SELECT to_json(list(r ORDER BY pax_min))::VARCHAR FROM avsec_reglas r);

-- Size choices (measured on Feb, Apr and Sep 2026: 78 KB -> 47 KB):
-- - ORDER BY tipo first: each process's series is contiguous, so neighboring values are similar
-- - PARQUET_VERSION v2: allows delta encodings (each value stored as the difference to the previous)
-- - DICTIONARY_SIZE_LIMIT 1000: dictionary encoding only for columns with up to 1000 distinct values
--   (tipo, booth counts); pax and dt_segmento have more, and compress better as deltas
-- - COMPRESSION_LEVEL 22: ZSTD's maximum; slower to write, just as fast to read
-- KV_METADATA stores in the file's footer when this ran (UTC; the site shows it as "Datos
-- actualizados") and the rules from step 6.
COPY (
    -- 7. Each arrival segment gets its hour's channels and pórticos, so the chart steps on the
    --    hour. Departure rows get NULL.
    SELECT
        v.*
        ,c.sc_channels::UTINYINT AS sc_channels
        ,c.k9_channels::UTINYINT AS k9_channels
        ,c.porticos::UTINYINT AS porticos
        -- where the 60 minutes that set the hour's channels and pórticos start, in minutes from
        -- the start of the hour (-30 to 30). The page adds up those six segments to show them.
        ,date_diff('minute', c.hora, c.inicio)::TINYINT AS sag_desde_min
    FROM viz_data v
    LEFT JOIN sag_por_hora c
        ON v.tipo = 'llegada'
        AND c.hora = date_trunc('hour', v.dt_segmento)
    ORDER BY v.tipo, v.dt_segmento
)
TO 'public/data/pax.parquet'
(
    FORMAT PARQUET
    ,COMPRESSION zstd
    ,COMPRESSION_LEVEL 22
    ,PARQUET_VERSION v2
    ,DICTIONARY_SIZE_LIMIT 1000
    ,KV_METADATA {
        actualizado: strftime(timezone('UTC', now()), '%Y-%m-%dT%H:%M:%SZ'),
        sag_reglas: getvariable('sag_reglas'),
        porticos_reglas: getvariable('porticos_reglas'),
        avsec_reglas: getvariable('avsec_reglas')
    }
);

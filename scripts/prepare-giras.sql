-- Writes public/data/giras.parquet, the flights of student groups (giras de estudio) that leave
-- Nuevo Pudahuel, from three inputs: the groups (data/proyeccion-giras.parquet, which jac-etl writes
-- outside this repo), the airlines' and airports' names (data/dimensiones.xlsx, a link to the
-- dimensions workbook jac-etl checks their codes against) and when the groups arrive at the
-- airport (data/reglas-giras.json).
-- A file of its own, apart from pax.parquet, with rules of its own: the groups change from week to
-- week and the projection once a month, so each one's update leaves the other file and its time
-- alone.

-- 1. The rule: how many hours before its STD a group presents at the airport. Read with a fixed
--    type, like data/reglas.json: a missing or misspelled key reads as NULL, and the check names it.
SET VARIABLE horas_antes = (
    FROM read_json('data/reglas-giras.json', columns = {presentacion_horas_antes_std: 'DOUBLE'})
);
SET VARIABLE regla_ok = (
    SELECT CASE
        WHEN h IS NULL OR h <= 0 OR h >= 24 OR h * 60 <> round(h * 60)
        THEN error('data/reglas-giras.json: presentacion_horas_antes_std must be the hours before its STD that a group presents at the airport: above 0 and below 24, in whole minutes (such as 3 or 2.5)')
        ELSE true
    END
    FROM (SELECT getvariable('horas_antes') AS h)
);

-- 2. The groups, by column name and with the types the site expects. jac-etl's other columns
--    don't reach the site: agencia (until it's clear the agencies can be public; this repo and
--    its site are) and archivo. The `fuente.` prefix makes a missing column say so, instead of
--    an error about the name being used before it is defined.
CREATE TEMP TABLE giras AS
SELECT
    fuente.fecha_vuelo::DATE AS fecha_vuelo
    -- Local wall-clock time; NULL while the STD is pending
    ,fuente.std_local::TIME AS std_local
    -- ICAO codes
    ,fuente.aerolinea::VARCHAR AS aerolinea
    -- Text: a flight number can carry letters
    ,fuente.numero_vuelo::VARCHAR AS numero_vuelo
    ,fuente.student_pax::INTEGER AS student_pax
    ,fuente.aeropuerto_destino::VARCHAR AS aeropuerto_destino
    -- Chilean airports' ICAO codes start with SC (SCIP Isla de Pascua, SCQP Temuco). A flight
    -- without a destination counts as international: in the lists so far, those were LATAM's
    -- 1276 and 1278, which go to Florianópolis.
    ,coalesce(fuente.aeropuerto_destino LIKE 'SC%', false) AS nacional
FROM read_parquet('data/proyeccion-giras.parquet') AS fuente
;

-- When jac-etl last changed the flights, from its file's footer (UTC): the site's "Giras
-- actualizadas". Not when this script runs: a new rule or a new copy of the workbook doesn't make
-- the groups newer, and the same flights, rule and names give the same file, byte for byte.
SET VARIABLE actualizado = (
    SELECT decode(value)
    FROM parquet_kv_metadata('data/proyeccion-giras.parquet')
    WHERE decode(key) = 'actualizado'
);
SET VARIABLE actualizado_ok = (
    SELECT CASE
        WHEN a IS NULL
        THEN error('data/proyeccion-giras.parquet: its footer has no `actualizado`, when jac-etl last changed the flights (UTC, such as 2026-12-01T14:26:48Z)')
        WHEN try_strptime(a, '%Y-%m-%dT%H:%M:%SZ') IS NULL
        THEN error(format('data/proyeccion-giras.parquet: its footer''s `actualizado`, `{}`, isn''t a UTC time such as 2026-12-01T14:26:48Z', a))
        ELSE true
    END
    FROM (SELECT getvariable('actualizado') AS a)
);

-- 3. The airlines' and destinations' IATA codes and names, from the workbook's sheets
--    dim_aerolinea (`nombre`) and dim_aeropuerto (`ciudad`), by ICAO code (`oaci`). Read on every
--    run, so the site always has the workbook's names: jac-etl's file keeps only the codes. Each
--    code's current row (vigente_hasta empty), or its latest one if a later edit closed it, as
--    jac-etl checks each new list against the current rows but not the flights it already keeps.
--    `*_vigentes` counts a code's current rows, for the checks below.
CREATE TEMP TABLE aerolineas AS
SELECT
    upper(trim(oaci)) AS aerolinea
    ,nullif(upper(trim(iata)), '') AS aerolinea_iata
    ,nullif(trim(nombre), '') AS aerolinea_nombre
    ,count(*) FILTER (WHERE coalesce(trim(vigente_hasta), '') = '')
        OVER (PARTITION BY upper(trim(oaci))) AS aerolinea_vigentes
FROM read_xlsx('data/dimensiones.xlsx', sheet = 'dim_aerolinea', header = true,
    all_varchar = true, stop_at_empty = false)
WHERE coalesce(trim(oaci), '') <> ''
-- vigente_hasta: an Excel date, a number; the last ones break ties, so each run picks the same row
QUALIFY row_number() OVER (
    PARTITION BY upper(trim(oaci))
    ORDER BY coalesce(trim(vigente_hasta), '') = '' DESC, try_cast(vigente_hasta AS DOUBLE) DESC NULLS LAST,
        nombre, iata
) = 1
;
CREATE TEMP TABLE aeropuertos AS
SELECT
    upper(trim(oaci)) AS aeropuerto_destino
    ,nullif(upper(trim(iata)), '') AS destino_iata
    ,nullif(trim(ciudad), '') AS destino_ciudad
    ,count(*) FILTER (WHERE coalesce(trim(vigente_hasta), '') = '')
        OVER (PARTITION BY upper(trim(oaci))) AS destino_vigentes
FROM read_xlsx('data/dimensiones.xlsx', sheet = 'dim_aeropuerto', header = true,
    all_varchar = true, stop_at_empty = false)
WHERE coalesce(trim(oaci), '') <> ''
QUALIFY row_number() OVER (
    PARTITION BY upper(trim(oaci))
    ORDER BY coalesce(trim(vigente_hasta), '') = '' DESC, try_cast(vigente_hasta AS DOUBLE) DESC NULLS LAST,
        ciudad, iata
) = 1
;

-- 4. Stop with a clear message if a row can't be placed, told apart or named. jac-etl checks the
--    lists; these check what this script and the site rely on. Each problem names how many
--    rows have it and the first of them.
SET VARIABLE giras_problemas = (
    SELECT 'data/proyeccion-giras.parquet: ' || string_agg(
        format('{} {} {} (the first: {})', n, CASE WHEN n = 1 THEN 'row' ELSE 'rows' END, problema, primera),
        '; ' ORDER BY orden
    )
    FROM (
        SELECT orden, problema, count(*) AS n, min(fila) AS primera
        FROM (
            SELECT *, concat_ws(' ', fecha_vuelo, std_local, aerolinea, numero_vuelo, aeropuerto_destino) AS fila
            FROM giras
            LEFT JOIN aerolineas USING (aerolinea)
            LEFT JOIN aeropuertos USING (aeropuerto_destino)
        ),
        LATERAL (
            SELECT 1 AS orden, 'without fecha_vuelo' AS problema
            WHERE fecha_vuelo IS NULL
            UNION ALL
            SELECT 2, 'without student_pax above 0'
            WHERE student_pax IS NULL OR student_pax <= 0
            UNION ALL
            SELECT 3, 'with an aerolinea that isn''t an ICAO code (3 letters)'
            WHERE aerolinea IS NULL OR NOT regexp_full_match(aerolinea, '[A-Z]{3}')
            UNION ALL
            -- An IATA code (FLN, IPC) would let a domestic flight through, as it doesn't start with SC
            SELECT 4, 'with an aeropuerto_destino that isn''t an ICAO code (4 letters), so domestic flights can''t be told apart'
            WHERE NOT regexp_full_match(aeropuerto_destino, '[A-Z]{4}')
            UNION ALL
            -- The names, for the flights the site shows
            SELECT 5, 'with an aerolinea that isn''t in data/dimensiones.xlsx (sheet dim_aerolinea, column oaci)'
            WHERE NOT nacional AND aerolinea IS NOT NULL AND aerolinea_vigentes IS NULL
            UNION ALL
            SELECT 6, 'with an aerolinea that has more than one current row in dim_aerolinea (vigente_hasta empty)'
            WHERE NOT nacional AND aerolinea_vigentes > 1
            UNION ALL
            SELECT 7, 'with an aerolinea without a nombre in dim_aerolinea'
            WHERE NOT nacional AND aerolinea_vigentes IS NOT NULL AND aerolinea_nombre IS NULL
            UNION ALL
            SELECT 8, 'with an aeropuerto_destino that isn''t in data/dimensiones.xlsx (sheet dim_aeropuerto, column oaci)'
            WHERE NOT nacional AND aeropuerto_destino IS NOT NULL AND destino_vigentes IS NULL
            UNION ALL
            SELECT 9, 'with an aeropuerto_destino that has more than one current row in dim_aeropuerto (vigente_hasta empty)'
            WHERE NOT nacional AND destino_vigentes > 1
            UNION ALL
            SELECT 10, 'with an aeropuerto_destino without a ciudad in dim_aeropuerto'
            WHERE NOT nacional AND destino_vigentes IS NOT NULL AND destino_ciudad IS NULL
        )
        GROUP BY orden, problema
    )
);
SET VARIABLE giras_ok = (
    SELECT CASE
        WHEN getvariable('giras_problemas') IS NOT NULL
        THEN error(getvariable('giras_problemas'))
        ELSE true
    END
);

-- 5. The international flights, with their airline's and destination's codes and names, and when
--    each group presents at the airport: dt_presentacion, a local wall-clock time like
--    pax.parquet's dt_segmento. A timestamp, not a time: an STD earlier than the rule's hours puts
--    it on the day before. NULL while the STD is pending.
-- KV_METADATA stores in the file's footer when jac-etl last changed the flights (from step 2) and
-- the rule's hours.
COPY (
    SELECT
        fecha_vuelo
        ,std_local
        ,fecha_vuelo + std_local
            - to_minutes(CAST(round(getvariable('horas_antes') * 60) AS BIGINT)) AS dt_presentacion
        ,aerolinea
        ,aerolinea_iata
        ,aerolinea_nombre
        ,numero_vuelo
        ,student_pax
        ,aeropuerto_destino
        ,destino_iata
        ,destino_ciudad
    FROM giras
    LEFT JOIN aerolineas USING (aerolinea)
    LEFT JOIN aeropuertos USING (aeropuerto_destino)
    WHERE NOT nacional
    -- Every column of the groups (the names follow their codes), so the same groups always give
    -- the same file
    ORDER BY fecha_vuelo, std_local NULLS LAST, aerolinea, numero_vuelo NULLS LAST,
        aeropuerto_destino NULLS LAST, student_pax
)
TO 'public/data/giras.parquet'
(
    FORMAT PARQUET
    ,COMPRESSION zstd
    ,COMPRESSION_LEVEL 22
    ,KV_METADATA {
        actualizado: getvariable('actualizado'),
        presentacion_horas_antes_std: format('{:g}', getvariable('horas_antes'))
    }
);

-- 6. What the file holds, for the terminal, since the script leaves flights out
SELECT
    count(*) FILTER (WHERE NOT nacional) AS flights
    ,coalesce(sum(student_pax) FILTER (WHERE NOT nacional), 0) AS students
    ,count(*) FILTER (WHERE NOT nacional AND std_local IS NULL) AS std_pending
    ,count(*) FILTER (WHERE nacional) AS domestic_left_out
FROM giras
;

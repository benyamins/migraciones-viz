-- Writes public/data/giras.parquet, the flights of student groups (giras de estudio) that leave
-- Nuevo Pudahuel, from two inputs: the groups (data/proyeccion-giras.parquet, which jac-etl writes
-- outside this repo) and when they arrive at the airport (data/reglas-giras.json).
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

-- 3. Stop with a clear message if a row can't be placed or told apart. jac-etl checks the
--    workbook; these check what this script and the site rely on. Each problem names how many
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

-- 4. The international flights, with when each group presents at the airport: dt_presentacion,
--    a local wall-clock time like pax.parquet's dt_segmento. A timestamp, not a time: an STD
--    earlier than the rule's hours puts it on the day before. NULL while the STD is pending.
-- KV_METADATA stores in the file's footer when this ran (UTC) and the rule's hours.
COPY (
    SELECT
        fecha_vuelo
        ,std_local
        ,fecha_vuelo + std_local
            - to_minutes(CAST(round(getvariable('horas_antes') * 60) AS BIGINT)) AS dt_presentacion
        ,aerolinea
        ,numero_vuelo
        ,student_pax
        ,aeropuerto_destino
    FROM giras
    WHERE NOT nacional
    -- Every column, so the same groups always give the same file
    ORDER BY fecha_vuelo, std_local NULLS LAST, aerolinea, numero_vuelo NULLS LAST,
        aeropuerto_destino NULLS LAST, student_pax
)
TO 'public/data/giras.parquet'
(
    FORMAT PARQUET
    ,COMPRESSION zstd
    ,COMPRESSION_LEVEL 22
    ,KV_METADATA {
        actualizado: strftime(timezone('UTC', now()), '%Y-%m-%dT%H:%M:%SZ'),
        presentacion_horas_antes_std: format('{:g}', getvariable('horas_antes'))
    }
);

-- 5. What the file holds, for the terminal, since the script leaves flights out
SELECT
    count(*) FILTER (WHERE NOT nacional) AS flights
    ,coalesce(sum(student_pax) FILTER (WHERE NOT nacional), 0) AS students
    ,count(*) FILTER (WHERE NOT nacional AND std_local IS NULL) AS std_pending
    ,count(*) FILTER (WHERE nacional) AS domestic_left_out
FROM giras
;

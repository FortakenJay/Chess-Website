-- Read-only review of the database. Safe to run: every statement is a SELECT.
-- Run each block on its own in the Supabase SQL editor and read the result.

-- 1. Which tables are big? (table + indexes, biggest first)
SELECT
  c.relname                                         AS table_name,
  pg_size_pretty(pg_total_relation_size(c.oid))     AS total_size,
  pg_size_pretty(pg_relation_size(c.oid))           AS table_size,
  pg_size_pretty(pg_indexes_size(c.oid))            AS index_size,
  c.reltuples::bigint                               AS estimated_rows
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY pg_total_relation_size(c.oid) DESC;

-- 2. The whole database against the plan's limit (500 MB on the free plan).
SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size;

-- 3. Puzzles: how many, from where, in which phase.
SELECT source, phase, count(*) AS puzzles
FROM public.puzzles
GROUP BY source, phase
ORDER BY source, phase;

-- 4. Puzzles per bucket (phase + motif + colour + 100-point rating band): how lopsided is it?
WITH buckets AS (
  SELECT count(*) AS n
  FROM public.puzzles
  WHERE source = 'lichess'
  GROUP BY phase, coalesce(motif, ''), color, coalesce(rating, 0) / 100
)
SELECT
  count(*)                                   AS buckets,
  min(n)                                     AS smallest,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY n)::int AS median,
  max(n)                                     AS largest,
  count(*) FILTER (WHERE n < 24)             AS buckets_under_24,
  sum(n)                                     AS lichess_puzzles
FROM buckets;

-- 5. What 02_trim_puzzles.sql would do: rows kept and rows removed at 60 per bucket.
WITH ranked AS (
  SELECT source,
         row_number() OVER (
           PARTITION BY source, phase, coalesce(motif, ''), color, coalesce(rating, 0) / 100
           ORDER BY md5(id)
         ) AS rn
  FROM public.puzzles
)
SELECT
  count(*)                                                     AS rows_now,
  count(*) FILTER (WHERE source <> 'lichess' OR rn <= 60)      AS rows_kept,
  count(*) FILTER (WHERE source = 'lichess' AND rn > 60)       AS rows_the_trim_would_remove
FROM ranked;

-- 6. Indexes that are never used (candidates to drop), biggest first.
SELECT
  s.relname                                      AS table_name,
  s.indexrelname                                 AS index_name,
  s.idx_scan                                     AS times_used,
  pg_size_pretty(pg_relation_size(s.indexrelid)) AS index_size
FROM pg_stat_user_indexes s
JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.schemaname = 'public' AND NOT i.indisprimary AND NOT i.indisunique
ORDER BY s.idx_scan ASC, pg_relation_size(s.indexrelid) DESC;

-- 7. Dead rows waiting for vacuum (bloat after big deletes or re-syncs).
SELECT relname AS table_name, n_live_tup AS live_rows, n_dead_tup AS dead_rows, last_autovacuum
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY n_dead_tup DESC;

-- 8. Per-player data: who has how much stored.
SELECT username, count(*) AS games, min(played_on) AS oldest, max(played_on) AS newest
FROM public.games
GROUP BY username
ORDER BY games DESC;

-- DESTRUCTIVE. Deletes most rows of public.puzzles for good.
-- Run 01_review.sql first and check block 5 ("rows_the_trim_would_remove").
--
-- What it does: keeps at most 60 Lichess puzzles per bucket (phase + motif + colour + 100-point
-- rating band) and every Chess.com puzzle. It builds a new table from the rows to keep, swaps it
-- in, and drops the old one. Dropping a table gives the disk space back at once; DELETE would not.
--
-- It is one transaction: if any statement fails, nothing changes.
-- Nothing references public.puzzles, and Lichess puzzles can be imported again
-- (npm run puzzles:import-full, now capped at the same 60 per bucket).

BEGIN;

SET LOCAL statement_timeout = '15min';  -- the window sort over millions of rows is slow, once

CREATE TABLE public.puzzles_keep (LIKE public.puzzles INCLUDING DEFAULTS INCLUDING CONSTRAINTS);

INSERT INTO public.puzzles_keep (id, source, rating, fen, solution, themes, phase, motif, color, url, created_at)
SELECT id, source, rating, fen, solution, themes, phase, motif, color, url, created_at
FROM (
  SELECT p.*,
         row_number() OVER (
           PARTITION BY source, phase, coalesce(motif, ''), color, coalesce(rating, 0) / 100
           ORDER BY md5(id)                -- a stable, arbitrary pick within the bucket
         ) AS rn
  FROM public.puzzles p
) ranked
WHERE source <> 'lichess' OR rn <= 60;

DROP TABLE public.puzzles;                 -- takes its indexes and policy with it
ALTER TABLE public.puzzles_keep RENAME TO puzzles;

ALTER TABLE public.puzzles ADD CONSTRAINT puzzles_pkey PRIMARY KEY (id);

-- The puzzle page filters by phase, motif and colour, then a rating range: one index serves that.
-- It replaces puzzles_filters_idx, which had no rating column.
CREATE INDEX puzzles_pick_idx ON public.puzzles (phase, motif, color, rating);
CREATE INDEX puzzles_source_rating_idx ON public.puzzles (source, rating);

-- Same access as before: anyone may read, only the service role writes.
ALTER TABLE public.puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY puzzles_select ON public.puzzles
  FOR SELECT TO anon, authenticated
  USING (true);
REVOKE ALL ON public.puzzles FROM anon, authenticated;
GRANT SELECT ON public.puzzles TO anon, authenticated;

COMMIT;

ANALYZE public.puzzles;

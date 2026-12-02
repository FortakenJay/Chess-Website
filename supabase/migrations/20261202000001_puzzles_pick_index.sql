-- Keeps a fresh project in step with production after the puzzle trim
-- (supabase/maintenance/02_trim_puzzles.sql, run on 2026-12-02).
-- The puzzle page filters by phase, motif and colour, then a rating range: one index serves that.
-- It replaces puzzles_filters_idx, which had no rating column. Safe to run more than once.

DROP INDEX IF EXISTS public.puzzles_filters_idx;
CREATE INDEX IF NOT EXISTS puzzles_pick_idx ON public.puzzles (phase, motif, color, rating);

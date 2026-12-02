# Database maintenance

Scripts you run by hand in the Supabase SQL editor. They are not migrations: nothing here runs on
deploy.

| File | What it does | Safe to run? |
| --- | --- | --- |
| `01_review.sql` | Reads sizes and counts: which tables are big, how many puzzles sit in each bucket, which indexes are unused, how many rows a trim would remove | Yes. It only reads |
| `02_trim_puzzles.sql` | Rebuilds `public.puzzles` keeping at most 60 per bucket, then drops the old table | **No. It deletes rows for good.** Run `01_review.sql` first and read its last result |

## Why the puzzle table grows

`npm run puzzles:import-full` used to stream the whole Lichess dump into `public.puzzles`: millions
of rows. The app asks for at most 120 puzzles per filter and is satisfied with 24
(`DB_SATISFIED` in `src/lib/puzzles/load.ts`), so nearly all of them were never read.

The importer is now capped: at most 60 puzzles per bucket, where a bucket is phase + motif + colour
+ a 100-point rating band. That is the same shape the puzzle page filters by. `--per-bucket 0`
brings the old behaviour back on purpose.

## Order

1. Run `01_review.sql`. Note the size of `puzzles` and the "rows the trim would remove" number.
2. If the numbers make sense, run `02_trim_puzzles.sql`. It is one transaction: if any step fails,
   nothing changes.
3. Run `01_review.sql` again and compare.

Nothing else references `public.puzzles` (no foreign keys), and every Lichess puzzle can be imported
again from the public dump. Chess.com puzzles are all kept.

## Log

| Date | What ran | Before | After |
| --- | --- | --- | --- |
| 2026-12-02 | `02_trim_puzzles.sql` | 1,200,072 puzzles, table 415 MB, database 461 MB | 55,899 puzzles (60 per bucket at most, all 7 Chess.com puzzles kept), table 21 MB, database 67 MB |

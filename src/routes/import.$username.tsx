import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { AppShell } from '@/components/AppShell'
import { ProgressPanel } from '@/components/ProgressPanel'
import { ShellSkeleton } from '@/components/ShellSkeleton'
import {
  ActionRow,
  Button,
  ButtonLink,
  ErrorText,
  PageHeader,
  Panel,
  fieldControlClass,
  fieldLabelClass,
} from '@/components/ui'
import type { GameAnalysis } from '@/lib/analysis/types'
import { analyzeGames } from '@/lib/analyzeClient'
import { useAuth } from '@/lib/auth'
import { useBackgroundSync } from '@/lib/backgroundSync'
import {
  DEFAULT_OPPONENT,
  MIN_PLIES,
  guessOpponent,
  guessSide,
  otbGameLink,
  outcomeFromResult,
  parseOtbGame,
  splitPgn,
  toRawGame,
  type OtbDraft,
  type Outcome,
  type Side,
} from '@/lib/otb'
import { persistGames } from '@/lib/persist'
import { refreshPlayerData } from '@/lib/queries'
import { getBrowserClient } from '@/lib/supabase/browser'
import { DEFAULT_MOVETIME } from '@/lib/sync/plan'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'
import { useSessionTitle } from '@/lib/useDocumentTitle'

export const Route = createFileRoute('/import/$username')({
  head: ({ params }) => playerHead('Board games', params.username),
  component: ImportPage,
})

type Row = {
  link: string
  source: string
  draft: OtbDraft
  side: Side | null
  opponent: string
  outcome: Outcome | null
  include: boolean
  /** Already in the library: importing again replaces the old analysis. */
  saved: boolean
  tooShort: boolean
}

type Stage =
  | { kind: 'idle' }
  | { kind: 'analyzing'; done: number; total: number; detail: string }
  | { kind: 'saving'; total: number }
  | { kind: 'done'; saved: number; flagged: number }

function ready(row: Row) {
  return row.include && row.side !== null && row.outcome !== null
}

function ImportPage() {
  const { username } = Route.useParams()
  const name = normalizeUsername(username)
  const { ready: authReady, user, profile } = useAuth()
  const sync = useBackgroundSync()
  const queryClient = useQueryClient()
  const owner = profile?.chess_com_username === name
  const syncing = sync.phase === 'checking' || sync.phase === 'syncing'
  const pasteId = useId()
  const fileId = useId()

  const [paste, setPaste] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [unreadable, setUnreadable] = useState<string[]>([])
  const [reading, setReading] = useState(false)
  const [stage, setStage] = useState<Stage>({ kind: 'idle' })
  const [error, setError] = useState<string | null>(null)
  const busy = reading || stage.kind === 'analyzing' || stage.kind === 'saving'

  useSessionTitle({
    page: 'Board games',
    library: name,
    activity: stage.kind === 'analyzing' ? 'Analyzing' : undefined,
  })

  if (!authReady) {
    return (
      <AppShell>
        <ShellSkeleton />
      </AppShell>
    )
  }
  if (!user || !owner) return <Navigate to="/" />

  async function read() {
    setReading(true)
    setError(null)
    setStage({ kind: 'idle' })
    try {
      const sources: Array<{ label: string; text: string }> = []
      for (const file of files) sources.push({ label: file.name, text: await file.text() })
      if (paste.trim()) sources.push({ label: 'pasted text', text: paste })

      const next: Row[] = []
      const bad: string[] = []
      const seen = new Set<string>()
      for (const { label, text } of sources) {
        const games = splitPgn(text)
        for (const [index, pgn] of games.entries()) {
          const where = games.length > 1 ? `${label}, game ${index + 1}` : label
          const draft = parseOtbGame(pgn)
          if (!draft) {
            bad.push(where)
            continue
          }
          const link = await otbGameLink(draft)
          if (seen.has(link)) continue // the same game twice in what was given
          seen.add(link)
          const side = guessSide(draft, name)
          next.push({
            link,
            source: where,
            draft,
            side,
            opponent: guessOpponent(draft, side),
            outcome: side ? outcomeFromResult(draft.result, side) : null,
            include: draft.plies >= MIN_PLIES,
            saved: false,
            tooShort: draft.plies < MIN_PLIES,
          })
        }
      }

      if (next.length > 0) {
        const { data, error: lookupError } = await getBrowserClient()
          .from('games')
          .select('game_link')
          .eq('username', name)
          .in(
            'game_link',
            next.map((row) => row.link),
          )
        if (lookupError) throw lookupError
        const known = new Set((data ?? []).map((row) => row.game_link))
        for (const row of next) {
          if (!known.has(row.link)) continue
          row.saved = true
          row.include = false
        }
      }
      setRows(next)
      setUnreadable(bad)
      if (next.length === 0 && bad.length === 0) setError('No games found. Choose a .pgn file or paste a PGN.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read those games')
    } finally {
      setReading(false)
    }
  }

  function update(link: string, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row) => {
        if (row.link !== link) return row
        const next = { ...row, ...patch }
        // Picking a side fills in what the PGN already says, unless the player set it.
        if (patch.side && patch.side !== row.side) {
          next.outcome = row.outcome ?? outcomeFromResult(row.draft.result, patch.side)
          next.opponent = row.opponent || guessOpponent(row.draft, patch.side)
        }
        return next
      }),
    )
  }

  async function importGames() {
    const chosen = rows.filter(ready)
    if (chosen.length === 0) return
    setError(null)
    const analyses: GameAnalysis[] = []
    try {
      const raws = chosen.map((row) =>
        toRawGame(row.draft, {
          username: name,
          side: row.side as Side,
          opponent: row.opponent,
          outcome: row.outcome as Outcome,
          link: row.link,
        }),
      )
      setStage({ kind: 'analyzing', done: 0, total: raws.length, detail: 'Starting Stockfish…' })
      await analyzeGames(raws, name, {
        movetime: DEFAULT_MOVETIME,
        onProgress: (info) =>
          setStage({
            kind: 'analyzing',
            done: info.gamesDone,
            total: info.gamesTotal,
            detail:
              info.plyTotal > 0
                ? `Game ${Math.min(info.gamesDone + 1, info.gamesTotal)}: move ${Math.ceil(info.ply / 2)} of ${Math.ceil(info.plyTotal / 2)}`
                : 'Starting Stockfish…',
          }),
        onGame: (analysis) => {
          analyses.push(analysis)
        },
      })
      setStage({ kind: 'saving', total: analyses.length })
      // Board games must not move the Chess.com sync cursor: the nightly catch-up reads it.
      await persistGames(getBrowserClient(), analyses, { updateSyncState: false })
      await refreshPlayerData(queryClient, name)
      const done = new Set(analyses.map((analysis) => analysis.gameLink))
      setRows((current) =>
        current.map((row) => (done.has(row.link) ? { ...row, saved: true, include: false } : row)),
      )
      setStage({
        kind: 'done',
        saved: analyses.length,
        flagged: analyses.reduce((sum, analysis) => sum + analysis.flagged.length, 0),
      })
    } catch (err) {
      setStage({ kind: 'idle' })
      setError(err instanceof Error ? err.message : 'Could not import those games')
    }
  }

  const chosen = rows.filter((row) => row.include)
  const missing = chosen.filter((row) => !ready(row)).length
  const canImport = chosen.length > 0 && missing === 0 && !busy && !syncing

  return (
    <AppShell username={name}>
      <PageHeader
        title="Board games"
        username={name}
        description="Games from a real board: the PGN files the Chess YOLO Vision camera saves, or any PGN. Stockfish analyses them in this browser and they join your library next to your Chess.com games."
      />

      <Panel className="mt-8 max-w-2xl" padding="md">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={fileId} className={fieldLabelClass}>
            PGN files
          </label>
          <input
            id={fileId}
            type="file"
            accept=".pgn,application/x-chess-pgn,text/plain"
            multiple
            disabled={busy}
            onChange={(event) => setFiles([...(event.target.files ?? [])])}
            className="text-sm text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:border file:border-line file:bg-surface-2 file:px-3 file:font-mono file:text-[11px] file:uppercase file:tracking-[0.06em] file:text-ink"
          />
          <p className="text-xs text-muted">
            The camera saves one file per game in its <span className="font-mono">exports/</span> folder. A file with
            many games works too.
          </p>
        </div>
        <div className="mt-5 flex flex-col gap-1.5">
          <label htmlFor={pasteId} className={fieldLabelClass}>
            Or paste a PGN
          </label>
          <textarea
            id={pasteId}
            value={paste}
            onChange={(event) => setPaste(event.target.value)}
            disabled={busy}
            rows={5}
            spellCheck={false}
            className={`${fieldControlClass} py-2 font-mono text-xs`}
            placeholder={'[Event "Club night"]\n[White "you"]\n...\n\n1. e4 e5 2. Nf3 ...'}
          />
        </div>
        <ActionRow className="mt-5">
          <Button
            variant="secondary"
            disabled={busy || (files.length === 0 && !paste.trim())}
            onClick={() => void read()}
          >
            {reading ? 'Reading…' : 'Read games'}
          </Button>
        </ActionRow>
      </Panel>

      {unreadable.length > 0 ? (
        <ErrorText>
          Could not read the moves in {unreadable.join(', ')}. Check that it is a PGN of a standard game.
        </ErrorText>
      ) : null}

      {rows.length > 0 ? (
        <section className="mt-8 max-w-4xl" aria-labelledby="games-found">
          <h2 id="games-found" className="font-display text-2xl uppercase leading-none text-ink">
            {rows.length} {rows.length === 1 ? 'game' : 'games'} found
          </h2>
          <p className="mt-2 text-sm text-muted">
            Tell LEAK which side you played. It judges only your moves.
          </p>
          <ol className="mt-4 list-none divide-y divide-line border border-line bg-surface/95 p-0">
            {rows.map((row) => (
              <GameRow key={row.link} row={row} disabled={busy} onChange={(patch) => update(row.link, patch)} />
            ))}
          </ol>
        </section>
      ) : null}

      {stage.kind === 'analyzing' ? (
        <div className="mt-6 max-w-xl">
          <ProgressPanel title="Analyzing board games" detail={stage.detail} done={stage.done} total={stage.total} />
        </div>
      ) : null}
      {stage.kind === 'saving' ? (
        <div className="mt-6 max-w-xl">
          <ProgressPanel title="Saving to your library" done={0} total={stage.total} />
        </div>
      ) : null}
      {stage.kind === 'done' ? (
        <Panel className="mt-6 max-w-xl border-l-4 border-l-accent" padding="md">
          <p className="font-display text-2xl uppercase leading-none text-ink">
            {stage.saved} {stage.saved === 1 ? 'game' : 'games'} added
          </p>
          <p className="mt-2 text-sm text-muted">
            {stage.flagged} flagged {stage.flagged === 1 ? 'position' : 'positions'}. They count in Results and show up
            in Drill like any other game.
          </p>
          <ActionRow className="mt-4">
            <ButtonLink to="/results/$username" params={{ username: name }} variant="primary">
              Open results
            </ButtonLink>
            <ButtonLink to="/drill/$username" params={{ username: name }} search={{ order: 'worst' }} variant="secondary">
              Drill them
            </ButtonLink>
          </ActionRow>
        </Panel>
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}

      {rows.length > 0 ? (
        <div className="mt-6 max-w-4xl">
          {syncing ? (
            <p className="mb-3 text-sm text-muted" role="status">
              A Chess.com sync is running. Import when it finishes: both use the same engine.
            </p>
          ) : missing > 0 ? (
            <p className="mb-3 text-sm text-muted" role="status">
              Pick your side and the result for {missing} {missing === 1 ? 'game' : 'games'}.
            </p>
          ) : null}
          <Button variant="primary" disabled={!canImport} onClick={() => void importGames()}>
            {stage.kind === 'analyzing'
              ? 'Analyzing…'
              : stage.kind === 'saving'
                ? 'Saving…'
                : `Analyze and add ${chosen.length} ${chosen.length === 1 ? 'game' : 'games'}`}
          </Button>
        </div>
      ) : null}
    </AppShell>
  )
}

function GameRow({
  row,
  disabled,
  onChange,
}: {
  row: Row
  disabled: boolean
  onChange: (patch: Partial<Row>) => void
}) {
  const id = useId()
  const { draft } = row
  const moves = Math.ceil(draft.plies / 2)
  const names = `${draft.white || 'White'} vs ${draft.black || 'Black'}`
  const note = row.tooShort
    ? `Only ${draft.plies} half-moves: left out unless you tick it.`
    : row.saved
      ? 'Already in your library. Tick it to analyse it again with these answers.'
      : null

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <input
          id={`${id}-include`}
          type="checkbox"
          checked={row.include}
          disabled={disabled}
          onChange={(event) => onChange({ include: event.target.checked })}
          className="mt-1 size-4 shrink-0 accent-[var(--color-accent)]"
        />
        <label htmlFor={`${id}-include`} className="min-w-0 flex-1">
          <span className="block font-mono text-xs text-muted tabular">
            {draft.date ?? 'No date'}
            {draft.time ? ` ${draft.time.slice(0, 5)}` : ''} · {moves} {moves === 1 ? 'move' : 'moves'} ·{' '}
            {draft.result === '*' ? 'no result' : draft.result}
          </span>
          <span className="mt-1 block truncate text-ink" translate="no">
            {names}
          </span>
          <span className="mt-0.5 block truncate font-mono text-[11px] text-muted">{row.source}</span>
          {note ? <span className="mt-1 block text-xs text-muted">{note}</span> : null}
        </label>
      </div>
      {row.include ? (
        <div className="mt-3 grid gap-3 pl-7 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-side`} className={fieldLabelClass}>
              You played
            </label>
            <select
              id={`${id}-side`}
              value={row.side ?? ''}
              disabled={disabled}
              onChange={(event) => onChange({ side: (event.target.value || null) as Side | null })}
              className={fieldControlClass}
              aria-invalid={row.side === null}
            >
              <option value="">Pick a side…</option>
              <option value="white">White</option>
              <option value="black">Black</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-outcome`} className={fieldLabelClass}>
              Result for you
            </label>
            <select
              id={`${id}-outcome`}
              value={row.outcome ?? ''}
              disabled={disabled}
              onChange={(event) => onChange({ outcome: (event.target.value || null) as Outcome | null })}
              className={fieldControlClass}
              aria-invalid={row.outcome === null}
            >
              <option value="">Pick a result…</option>
              <option value="win">Win</option>
              <option value="loss">Loss</option>
              <option value="draw">Draw</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-opponent`} className={fieldLabelClass}>
              Opponent
            </label>
            <input
              id={`${id}-opponent`}
              value={row.opponent}
              disabled={disabled}
              onChange={(event) => onChange({ opponent: event.target.value })}
              className={fieldControlClass}
              placeholder={DEFAULT_OPPONENT}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
      ) : null}
    </li>
  )
}

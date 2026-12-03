import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense, useMemo, useState } from 'react'
import { LeakVerdict } from '@/components/LeakVerdict'
import { NextSteps } from '@/components/TrainingLoop'
import { EmptyState, ResultsSkeleton, SelectField } from '@/components/ui'
import { usePlayerData } from '@/lib/queries'
import { useResultsModel } from '@/lib/resultsModel'
import { defaultTimeframe, TIMEFRAME_LABEL, type Timeframe } from '@/lib/stats'
import { trainingLoop } from '@/lib/trainingLoop'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'
import { SessionTitle } from '@/lib/useDocumentTitle'

const ResultsCharts = lazy(() =>
  import('@/components/ResultsCharts').then((mod) => ({ default: mod.ResultsCharts })),
)

export const Route = createFileRoute('/results/$username/')({
  head: ({ params }) => playerHead('Results', params.username),
  component: ResultsOverview,
})

function ResultsOverview() {
  const { username } = Route.useParams()
  const name = normalizeUsername(username)
  const query = usePlayerData(name)
  const games = query.data?.games ?? []
  const positions = query.data?.positions ?? []
  const attempts = query.data?.attempts ?? []
  // Until the reader picks a period, open on the narrowest one that has enough games.
  const [picked, setPicked] = useState<Timeframe | null>(null)
  const fallback = useMemo(() => defaultTimeframe(games.map((game) => game.played_on)), [games])
  const timeframe = picked ?? fallback
  const model = useResultsModel(games, positions, attempts, timeframe)
  const steps = useMemo(
    () =>
      trainingLoop({
        headline: model.headline,
        games: model.filteredGames,
        positions: model.filteredPositions,
      }),
    [model.headline, model.filteredGames, model.filteredPositions],
  )
  // The charts are the heaviest part of the page and most visits never open them.
  const [numbersOpen, setNumbersOpen] = useState(false)
  const hasGames = model.filteredGames.length > 0

  return (
    <>
      <SessionTitle page="Results" library={name} />
      {/* The period is a filter, not a section: a select, so it does not read as a second tab row. */}
      <div className="mt-4 flex justify-end">
        <SelectField
          label="Period"
          value={timeframe}
          onChange={(value) => setPicked(value as Timeframe)}
          options={Object.keys(TIMEFRAME_LABEL)}
          labels={TIMEFRAME_LABEL}
          size="md"
          className="w-full sm:w-auto"
        />
      </div>
      {hasGames ? (
        <>
          <LeakVerdict username={name} model={model} timeframe={timeframe} step={steps[0]} />
          <NextSteps username={name} steps={steps.slice(1)} />
          <details
            className="group mt-8 border border-line bg-surface/95"
            onToggle={(event) => {
              if (event.currentTarget.open) setNumbersOpen(true)
            }}
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-display text-xl uppercase leading-none text-ink">The numbers</span>
                <span className="mt-1.5 block text-sm text-muted">
                  Phases, tactics, precision, endgames and trend, as charts.
                </span>
              </span>
              <span
                className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted group-open:hidden"
                aria-hidden
              >
                Show
              </span>
              <span
                className="hidden font-mono text-[11px] uppercase tracking-[0.1em] text-muted group-open:inline"
                aria-hidden
              >
                Hide
              </span>
            </summary>
            <div className="border-t border-line px-4 pb-6 sm:px-5">
              {numbersOpen ? (
                <Suspense fallback={<ResultsSkeleton className="mt-6" />}>
                  <ResultsCharts model={model} />
                </Suspense>
              ) : null}
            </div>
          </details>
        </>
      ) : (
        <EmptyState className="mt-6">
          No analyzed games for {TIMEFRAME_LABEL[timeframe].toLowerCase()}. Pick a longer period above.
        </EmptyState>
      )}
    </>
  )
}

import { StepCta } from '@/components/TrainingLoop'
import { Panel } from '@/components/ui'
import type { ResultsModel } from '@/lib/resultsModel'
import { MOTIF_LABEL, PHASE_LABEL, TIMEFRAME_LABEL, type Timeframe } from '@/lib/stats'
import type { LoopStep } from '@/lib/trainingLoop'

/** The page's first screen: the biggest leak, the number behind it, and one thing to do about it. */
export function LeakVerdict({
  username,
  model,
  timeframe,
  step,
}: {
  username: string
  model: ResultsModel
  timeframe: Timeframe
  step: LoopStep | undefined
}) {
  const headline = model.headline
  return (
    <Panel className="relative mt-6 overflow-hidden border-l-4 border-l-blunder" padding="md">
      <span
        className="pointer-events-none absolute -right-5 -top-16 font-display text-[12rem] leading-none text-ink/[0.025]"
        aria-hidden
      >
        ×
      </span>
      <p className="relative font-mono text-[11px] uppercase tracking-[0.1em] text-blunder-text">
        Your biggest leak · {TIMEFRAME_LABEL[timeframe]}
      </p>
      {headline ? (
        <>
          <h2 className="relative mt-3 max-w-3xl text-pretty font-display text-4xl uppercase leading-[0.95] tracking-[-0.02em] md:text-6xl">
            {PHASE_LABEL[headline.phase]} is where the position breaks.
          </h2>
          <p className="relative mt-4 max-w-2xl text-pretty text-sm leading-6 text-muted">
            <span className="font-mono tabular text-bone">{headline.errorPct}%</span> of your moves
            there are blunders or mistakes.
            {headline.topMotif ? (
              <>
                {' '}
                The pattern behind most of them:{' '}
                <span className="text-ink">
                  {(MOTIF_LABEL[headline.topMotif] ?? headline.topMotif.replaceAll('_', ' ')).toLowerCase()}
                </span>{' '}
                (<span className="font-mono tabular">{headline.motifShare}%</span> of tagged blunders).
              </>
            ) : null}
          </p>
        </>
      ) : (
        <h2 className="relative mt-3 max-w-2xl text-pretty font-display text-3xl uppercase leading-none">
          Not enough moves yet to name one leak.
        </h2>
      )}
      {step ? (
        <div className="relative mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <StepCta username={username} action={step.primary} variant="primary" />
          {step.secondary ? <StepCta username={username} action={step.secondary} variant="secondary" /> : null}
        </div>
      ) : null}
      <p className="relative mt-5 font-mono text-xs text-muted">
        From <span className="tabular">{model.filteredGames.length}</span> games
        {model.rangeStart ? (
          <>
            {' '}
            since <span className="tabular">{model.rangeStart}</span>
          </>
        ) : null}{' '}
        · <span className="tabular">{model.filteredPositions.length}</span> flagged positions
      </p>
    </Panel>
  )
}

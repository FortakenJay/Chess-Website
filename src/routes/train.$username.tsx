import { createFileRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'
import { ButtonLink, PageHeader } from '@/components/ui'
import { usePlayerData } from '@/lib/queries'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'
import { SessionTitle } from '@/lib/useDocumentTitle'

export const Route = createFileRoute('/train/$username')({
  head: ({ params }) => playerHead('Train', params.username),
  component: TrainPage,
})

/** One page for every way to practise, so the header needs one item instead of five. */
function TrainPage() {
  const { username } = Route.useParams()
  const name = normalizeUsername(username)
  const query = usePlayerData(name)
  const flagged = query.data?.positions.length ?? 0
  const params = { username: name }

  return (
    <AppShell username={name}>
      <SessionTitle page="Train" library={name} />
      <PageHeader
        title="Train"
        username={name}
        description="Five ways to work on the leak. Start at the top."
      />
      <ol className="mt-8 list-none divide-y divide-line border border-line bg-surface/95 p-0">
        <Mode
          kicker="Your own mistakes"
          title="Drill"
          body={
            flagged > 0
              ? `${flagged} positions where you went wrong. Guess the move before the engine shows it.`
              : 'Positions where you went wrong. Guess the move before the engine shows it.'
          }
        >
          <ButtonLink variant="primary" className="w-full sm:w-auto" to="/drill/$username" params={params} search={{ order: 'worst' }}>
            Open drills
          </ButtonLink>
        </Mode>
        <Mode kicker="Tactics" title="Puzzles" body="Tactics puzzles at your rating.">
          <ButtonLink variant="secondary" className="w-full sm:w-auto" to="/puzzles/$username" params={params}>
            Solve puzzles
          </ButtonLink>
        </Mode>
        <Mode kicker="Openings" title="Opening trainer" body="Drill the lines you already play, or learn a new one.">
          <ButtonLink variant="secondary" className="w-full sm:w-auto" to="/trainer/$username" params={params}>
            Train openings
          </ButtonLink>
        </Mode>
        <Mode kicker="Study" title="Roadmap" body="Topics and pawn structures to study, in order.">
          <ButtonLink variant="secondary" className="w-full sm:w-auto" to="/roadmap/$username" params={params}>
            Open roadmap
          </ButtonLink>
        </Mode>
        <Mode kicker="Browse" title="All positions" body="Every flagged move in one table, with filters.">
          <ButtonLink variant="secondary" className="w-full sm:w-auto" to="/positions/$username" params={params}>
            Browse positions
          </ButtonLink>
        </Mode>
      </ol>
    </AppShell>
  )
}

function Mode({
  kicker,
  title,
  body,
  children,
}: {
  kicker: string
  title: string
  body: string
  children: React.ReactNode
}) {
  return (
    <li className="flex flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-accent">{kicker}</p>
        <h2 className="mt-1.5 font-display text-2xl uppercase leading-none text-ink">{title}</h2>
        <p className="mt-2 max-w-xl text-pretty text-sm leading-6 text-muted">{body}</p>
      </div>
      <div className="flex w-full shrink-0 sm:w-auto">{children}</div>
    </li>
  )
}

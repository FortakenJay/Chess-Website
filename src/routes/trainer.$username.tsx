import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'
import { OpeningTrainer, parseTrainerTab, type TrainerTab } from '@/components/OpeningTrainer'
import { BoardPageSkeleton, PageHeader } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { useOpeningTrainer } from '@/lib/openings/useOpeningTrainer'
import { movedTrainerTab, type StudyTab } from '@/lib/roadmap/studyTab'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'

type TrainerSearch = {
  tab?: TrainerTab
  /** Only on old links, which beforeLoad sends to the Study page. */
  moved?: StudyTab
  structure?: string
  study?: string
}

const DESCRIPTION: Record<TrainerTab, string> = {
  theory: 'The lines you already play. Weak spots skip the lesson and go straight to recall.',
  learn: 'Pick a new line. A short lesson in the order people play it, then recall it from memory.',
}

export const Route = createFileRoute('/trainer/$username')({
  // Foundations, Endgames and Structures moved to the Study page: keep old links working.
  beforeLoad: ({ params, search }) => {
    if (!search.moved) return
    throw redirect({
      to: '/roadmap/$username',
      params,
      search: {
        tab: search.moved === 'roadmap' ? undefined : search.moved,
        structure: search.structure,
        study: search.study,
      },
    })
  },
  head: ({ params, match }) =>
    playerHead(parseTrainerTab(match.search.tab) === 'learn' ? 'Learn' : 'Openings', params.username),
  validateSearch: (search: Record<string, unknown>): TrainerSearch => {
    const moved = movedTrainerTab(search.tab)
    if (moved) {
      return {
        moved,
        structure: typeof search.structure === 'string' ? search.structure : undefined,
        study: typeof search.study === 'string' ? search.study : undefined,
      }
    }
    return { tab: parseTrainerTab(typeof search.tab === 'string' ? search.tab : undefined) }
  },
  component: TrainerPage,
})

function TrainerPage() {
  const { username } = Route.useParams()
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  const name = normalizeUsername(username)
  const { ready } = useAuth()
  const trainer = useOpeningTrainer(name)
  const module = parseTrainerTab(tab)
  const boardMode =
    trainer.phase === 'recall' || trainer.phase === 'reason' || trainer.phase === 'lesson'

  return (
    <AppShell username={name} dense={boardMode}>
      {!ready || trainer.phase === 'loading' ? (
        <BoardPageSkeleton label="Loading opening trainer" className="mt-0" />
      ) : (
        <div
          className={
            boardMode
              ? 'flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden'
              : 'flex flex-1 flex-col'
          }
        >
          {boardMode ? null : (
            <PageHeader
              className="shrink-0 pb-3"
              title="Openings"
              username={name}
              description={DESCRIPTION[module]}
            />
          )}
          <div className={boardMode ? 'lg:min-h-0 lg:h-full lg:overflow-hidden' : 'mt-4 min-w-0'}>
            <OpeningTrainer
              trainer={trainer}
              username={name}
              tab={module}
              onTabChange={(next) => {
                void navigate({ search: { tab: next } })
              }}
            />
          </div>
        </div>
      )}
    </AppShell>
  )
}

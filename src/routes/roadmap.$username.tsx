import { createFileRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'
import { ChessRoadmap } from '@/components/ChessRoadmap'
import { EndgamesPanel } from '@/components/EndgamesPanel'
import { PawnStructureLab } from '@/components/PawnStructureLab'
import { PageHeader, SegmentedControl } from '@/components/ui'
import { roadmapNodeById } from '@/lib/roadmap/topics'
import { parseStudyTab, STUDY_TABS, type StudyTab } from '@/lib/roadmap/studyTab'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'

type StudySearch = {
  tab?: StudyTab
  node?: string
  structure?: string
  study?: string
}

const DESCRIPTION: Record<StudyTab, string> = {
  roadmap: 'Tactics, named openings, structures and endgames, in order. Playing a line does not mark it done. You do.',
  endgames: 'Your leaked endings first. Then convert technique positions against a club-strength engine.',
  structures: 'The pawn skeletons your openings turn into, and the plans that go with them.',
}

const TITLE: Record<StudyTab, string> = { roadmap: 'Roadmap', endgames: 'Endgames', structures: 'Structures' }

export const Route = createFileRoute('/roadmap/$username')({
  validateSearch: (search: Record<string, unknown>): StudySearch => {
    const str = (key: string) => (typeof search[key] === 'string' ? (search[key] as string) : undefined)
    const tab = parseStudyTab(str('tab'))
    return {
      tab: tab === 'roadmap' ? undefined : tab,
      node: str('node'),
      structure: str('structure'),
      study: str('study'),
    }
  },
  head: ({ params, match }) => {
    const tab = parseStudyTab(match.search.tab)
    const node = tab === 'roadmap' && match.search.node ? roadmapNodeById(match.search.node)?.title : undefined
    return playerHead(TITLE[tab], params.username, node)
  },
  component: StudyPage,
})

function StudyPage() {
  const { username } = Route.useParams()
  const { tab, node, structure, study } = Route.useSearch()
  const navigate = Route.useNavigate()
  const name = normalizeUsername(username)
  const current = parseStudyTab(tab)
  const converting = current === 'endgames' && Boolean(study)

  if (converting) {
    return (
      <AppShell username={name} dense>
        <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          <EndgamesPanel
            username={name}
            studyId={study}
            onStudyChange={(next) => void navigate({ search: { tab: 'endgames', study: next } })}
          />
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell username={name}>
      <PageHeader title="Study" username={name} description={DESCRIPTION[current]} />
      <SegmentedControl
        label="Study"
        value={current}
        onChange={(next) => void navigate({ search: { tab: next === 'roadmap' ? undefined : next } })}
        className="mt-6 sm:mt-6"
        options={STUDY_TABS}
      />
      <div className="mt-5 min-w-0">
        {current === 'roadmap' ? <ChessRoadmap username={name} selectedId={node} /> : null}
        {current === 'endgames' ? (
          <EndgamesPanel
            username={name}
            onStudyChange={(next) => void navigate({ search: { tab: 'endgames', study: next } })}
          />
        ) : null}
        {current === 'structures' ? <PawnStructureLab username={name} initialId={structure} /> : null}
      </div>
    </AppShell>
  )
}

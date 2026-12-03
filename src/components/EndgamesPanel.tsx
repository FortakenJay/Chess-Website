import { EndgameConvert } from '@/components/EndgameConvert'
import { ActionRow, Button, ButtonLink, Callout, Kicker } from '@/components/ui'
import { usePlayerData } from '@/lib/queries'
import { convertibleStudy } from '@/lib/roadmap/study'
import { ROADMAP_TRACKS, roadmapNodeById } from '@/lib/roadmap/topics'

/** Study → Endgames: your leaked endings, then technique positions to convert against an engine. */
export function EndgamesPanel({
  username,
  studyId,
  onStudyChange,
}: {
  username: string
  studyId?: string
  onStudyChange?: (study?: string) => void
}) {
  const player = usePlayerData(username)
  const leaked = (player.data?.positions ?? []).filter((row) => row.phase === 'endgame')
  const track = ROADMAP_TRACKS.find((row) => row.id === 'endgames')
  const converting = studyId ? convertibleStudy(studyId) : null
  const convertingTitle = studyId ? (roadmapNodeById(studyId)?.title ?? converting?.task) : null

  if (converting) {
    return (
      <EndgameConvert
        fen={converting.fen}
        title={convertingTitle ?? converting.task}
        onExit={() => onStudyChange?.(undefined)}
      />
    )
  }

  return (
    <div className="pb-4">
      <Callout>
        <Kicker tone="accent">Endgames</Kicker>
        <h2 className="mt-3 max-w-[16ch] font-display text-4xl uppercase leading-[0.92] text-ink sm:text-5xl">
          Convert what you leak
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">
          Your flagged endings first. Then convert the technique positions against a club-strength
          engine (depth 10 — not library analysis). Playing a game still does not mark a node done.
        </p>
        <ActionRow className="mt-6">
          <ButtonLink
            variant="primary"
            to="/drill/$username"
            params={{ username }}
            search={{ phase: 'endgame', order: 'worst' }}
          >
            Drill these ({leaked.length})
          </ButtonLink>
          <ButtonLink
            variant="secondary"
            to="/results/$username/endgames"
            params={{ username }}
          >
            Results
          </ButtonLink>
        </ActionRow>
      </Callout>
      {track ? (
        <ul className="mt-5 divide-y divide-line border border-line">
          {track.nodes.map((node) => {
            const playable = convertibleStudy(node.id)
            return (
              <li key={node.id} className="px-4 py-3">
                <p className="font-medium text-ink">{node.title}</p>
                <p className="mt-1 text-sm leading-5 text-muted">{node.why}</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  {playable ? (
                    <Button className="w-full sm:w-auto" onClick={() => onStudyChange?.(node.id)}>
                      Convert vs engine
                    </Button>
                  ) : null}
                  <ButtonLink
                    variant={playable ? 'secondary' : 'primary'}
                    className="w-full sm:w-auto"
                    to="/roadmap/$username"
                    params={{ username }}
                    search={{ node: node.id }}
                  >
                    Open the topic
                  </ButtonLink>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}


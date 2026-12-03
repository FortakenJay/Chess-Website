import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'
import { ResultsSectionNav } from '@/components/ResultsSectionNav'
import { ButtonLink, EmptyState, PageHeader, ResultsSkeleton } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { usePlayerData } from '@/lib/queries'
import { normalizeUsername } from '@/lib/username'
import { playerHead } from '@/lib/pageTitle'
import { formatUtcStamp } from '@/lib/utcStamp'

export const Route = createFileRoute('/results/$username')({
  head: ({ params }) => playerHead('Results', params.username),
  component: ResultsLayout,
})

/** ISO timestamps from Supabase are already UTC; avoid Intl during render. */

function ResultsLayout() {
  const { username } = Route.useParams()
  const name = normalizeUsername(username)
  const { profile } = useAuth()
  const owner = profile?.chess_com_username === name
  const query = usePlayerData(name)
  const games = query.data?.games ?? []
  const lastSyncedAt = query.data?.sync?.last_synced_at ?? null
  const lastSyncLabel = lastSyncedAt ? formatUtcStamp(lastSyncedAt) : null

  if (
    owner &&
    query.data &&
    !query.isFetching &&
    !query.isError &&
    games.length === 0 &&
    !query.data.sync
  ) {
    return <Navigate to="/analyze/$username" params={{ username: name }} />
  }

  return (
    <AppShell username={name}>
      <PageHeader
        title="Results"
        username={name}
        meta={
          lastSyncLabel ? (
            <p className="font-mono text-xs text-muted">Last sync {lastSyncLabel} UTC</p>
          ) : null
        }
        actions={
          owner ? (
            <ButtonLink to="/analyze/$username" params={{ username: name }} variant="secondary">
              Sync now
            </ButtonLink>
          ) : null
        }
      />

      {query.isLoading ? <ResultsSkeleton /> : null}

      {!query.isLoading && games.length === 0 ? (
        <EmptyState className="mt-10 max-w-lg">
          <EmptyState.Title>No stored analysis</EmptyState.Title>
          {owner ? (
            <EmptyState.Body>
              Run the first backfill. Stockfish runs in this browser.
            </EmptyState.Body>
          ) : (
            <EmptyState.Body>
              Sign in and link this Chess.com username to analyze it. Preview only shows data that
              already exists.
            </EmptyState.Body>
          )}
          {owner ? (
            <EmptyState.Actions>
              <ButtonLink to="/analyze/$username" params={{ username: name }} variant="primary">
                Run the first backfill
              </ButtonLink>
            </EmptyState.Actions>
          ) : null}
        </EmptyState>
      ) : null}

      {games.length > 0 ? (
        <>
          <ResultsSectionNav username={name} />
          <Outlet />
        </>
      ) : null}
    </AppShell>
  )
}

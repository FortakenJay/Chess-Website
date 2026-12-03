---
tags:
  - audience/llm
---

# ROUTES

File routes in `src/routes/`. `$username` = Chess.com handle.

| Path | File | Authz |
| --- | --- | --- |
| `/` | `index.tsx` | Logged-out landing; linked → Results; signed-in unbound → UsernamePrompt |
| `/login` | `login.tsx` | Public |
| `/signup` | `signup.tsx` | Public; validates handle before signup |
| `/auth/callback` | `auth.callback.tsx` | PKCE |
| `/results/$username` | `results.$username.tsx` | Public read |
| `/results/$username/` | `results.$username.index.tsx` | Overview: biggest leak + one action, next steps, charts behind a disclosure |
| `/results/$username/openings` | `results.$username.openings.tsx` | White/Black lists, no peer column |
| `/results/$username/strategy` | `results.$username.strategy.tsx` | Peer RPC |
| `/results/$username/endgames` | `results.$username.endgames.tsx` | Peer RPC |
| `/train/$username` | `train.$username.tsx` | Public. Hub: Drill, Puzzles, Openings, Study, All positions |
| `/positions/$username` | `positions.$username.tsx` | Public read; filters → drill query |
| `/drill/$username` | `drill.$username.tsx` | Public practice; attempts owner-only |
| `/puzzles/$username` | `puzzles.$username.tsx` | Public |
| `/trainer/$username` | `trainer.$username.tsx` | Openings. Public catalog; progress owner-only. `?tab=theory\|learn`. Old `?tab=foundations\|endgames\|structures` links redirect to `/roadmap` (`beforeLoad`) |
| `/roadmap/$username` | `roadmap.$username.tsx` | Study. `?tab=` (none = roadmap) `\|endgames\|structures`; `&node=` roadmap topic, `&structure=` structure lab, `&study=` endgame convert (board mode) |
| `/review` | `review.tsx` / `review.index.tsx` | Ephemeral |
| `/review/$username` | `review.$username.tsx` | Ephemeral; live analysis uses shared depth prefs |
| `/analyze/$username` | `analyze.$username.tsx` | Owner sync UI |
| `/import/$username` | `import.$username.tsx` | Owner only. Board games: PGN upload/paste → analyse → `persistGames(..., { updateSyncState: false })`. Logic in `src/lib/otb.ts` |
| `/preview` | `preview.tsx` | Marketing proof |
| `/strategy/$username` | `strategy.$username.tsx` | Redirect → Results strategy |
| `/endgames/$username` | `endgames.$username.tsx` | Redirect → Results endgames |
| `/openings/$username` | `openings.$username.tsx` | Redirect → Results openings |
| `/api/sync-user` | `api/sync-user.ts` | `Authorization: Bearer CRON_SECRET` |
| `/api/weekly-report` | `api/weekly-report.ts` | `Authorization: Bearer CRON_SECRET`. Mondays 15:00 UTC. Posts `CLUB_USERNAMES`' last 7 days to `DISCORD_WEBHOOK_URL`; `?dry=1` returns the messages. Logic in `src/lib/weeklyReport.ts` |

AppShell nav: Results, Train, Review. Train is one item for `/train`, `/drill`, `/puzzles`, `/trainer`, `/roadmap` and `/positions` (`TRAIN_ROUTES` in `AppShell.tsx`) and is marked active on all of them. Owner-only Sync when `profile.chess_com_username === route username`.

---
tags:
  - audience/llm
  - domain/identity
---

# _identity

Job: session + one Chess.com handle per user.

Owns: `auth.tsx`, `profile.ts`, `avatar.ts`, `avatar.server.ts`, `login.tsx`, `signup.tsx`, `auth.callback.tsx`, `profiles`, RPCs `link_chess_username` / `linked_username`.

Flow: validate handle → signUp (handle in metadata) → session → `link_chess_username(handle)` using `auth.uid()` → cache avatar (failure OK).

MUST NOT: pass `user_id` from client into link RPC.
MUST NOT: fail username bind because avatar Storage failed.
MUST: owner mutations only if route username === `profiles.chess_com_username`.

Auth is email/password + PKCE. README magic-link is stale — do not reintroduce copy that claims magic-link unless you change the forms.

Rule: `.cursor/rules/auth.mdc`.

Sign-up edges (all in `src/lib/authMessages.ts`, `SignupForm.tsx`, `auth.callback.tsx`):
MUST: errors go through `friendlyAuthError`; never show raw Supabase or Postgres text.
MUST: an existing email is detected by `data.user.identities.length === 0` (Supabase reports success and sends nothing).
MUST: `/auth/callback` waits on `getSession()` before exchanging `?code=` itself (supabase-js already exchanges it at start); a failed exchange shows "Email confirmed, log in" because the link confirms the account even when it is opened in another browser.
MUST: `next` goes through `safeNextPath`.
`purge_expired_games` is callable by `authenticated` and `service_role` only, and refuses an API caller with no linked username (migration `20261202000000`).

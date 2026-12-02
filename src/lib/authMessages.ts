/**
 * Auth errors arrive as Supabase or Postgres text. These turn them into a sentence that says what
 * happened and what to do next.
 */
const MESSAGES: Array<[RegExp, string]> = [
  [/already registered|already been registered|user already exists/i, 'That email already has an account. Log in instead.'],
  [/email not confirmed/i, 'Confirm your email first. Open the link we sent you, then log in.'],
  [/invalid login credentials/i, 'Wrong email or password.'],
  [
    /rate limit|only request this after|too many requests/i,
    'Too many attempts in a short time. Wait a minute, then try again.',
  ],
  [
    /profiles_chess_com_username_key|duplicate key/i,
    'That Chess.com username is already linked to another LEAK account.',
  ],
  [/not authenticated/i, 'Log in first.'],
  [/password should be|weak password/i, 'Choose a longer, less common password.'],
  [/failed to fetch|networkerror|load failed/i, 'No connection. Check your internet and try again.'],
]

export function friendlyAuthError(error: unknown, fallback: string): string {
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  for (const [pattern, message] of MESSAGES) {
    if (pattern.test(text)) return message
  }
  return text || fallback
}

/** Only ever send people to a page of this site after sign-in. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
  return next
}

/** Where the confirmation email should bring a new player back to. */
export function signupRedirect(origin: string, handle: string): string {
  return `${origin}/auth/callback?next=${encodeURIComponent(`/analyze/${handle}`)}`
}

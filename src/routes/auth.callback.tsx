import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ButtonLink } from '@/components/ui'
import { safeNextPath } from '@/lib/authMessages'
import { getBrowserClient } from '@/lib/supabase/browser'
import { titleHead } from '@/lib/pageTitle'

export const Route = createFileRoute('/auth/callback')({
  head: () => titleHead('Signing in'),
  component: AuthCallback,
})

type Problem = 'other-browser' | 'bad-link'

function AuthCallback() {
  const navigate = useNavigate()
  const [problem, setProblem] = useState<Problem | null>(null)

  useEffect(() => {
    const url = new URL(window.location.href)
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
    const code = url.searchParams.get('code')
    const failed = Boolean(
      url.searchParams.get('error') ||
        url.searchParams.get('error_description') ||
        hash.get('error') ||
        hash.get('error_description'),
    )
    const next = safeNextPath(url.searchParams.get('next'))
    const supabase = getBrowserClient()
    let cancelled = false

    async function run() {
      // supabase-js trades ?code= for a session while it starts; getSession waits for that, so the
      // code is not spent twice.
      let session = (await supabase.auth.getSession()).data.session
      if (!session && code && !failed) {
        const exchanged = await supabase.auth.exchangeCodeForSession(code)
        session = exchanged.error ? null : exchanged.data.session
      }
      if (cancelled) return
      if (session || (!code && !failed)) {
        // Signed in, or nothing to do here (someone opened this page by hand).
        navigate({ to: (session ? next : '/') as '/', replace: true })
        return
      }
      // The email link confirms the account before it gets here. Opened in another browser or app,
      // it cannot also sign in: the sign-in secret stayed where the form was filled in.
      setProblem(failed ? 'bad-link' : 'other-browser')
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [navigate])

  if (!problem) {
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-xs text-muted" role="status">
        Completing sign-in…
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-ink">
      <div className="w-full max-w-md border border-line border-l-4 border-l-accent bg-surface p-6 sm:p-8">
        <h1 className="font-display text-3xl uppercase leading-none">
          {problem === 'other-browser' ? 'Email confirmed' : 'That link did not work'}
        </h1>
        <p className="mt-4 text-sm leading-6 text-muted">
          {problem === 'other-browser'
            ? 'Your account is ready. This link was opened in a different browser or app than the one you signed up in, so log in here to continue.'
            : 'The link has expired or was already used. If you confirmed before, log in. If not, sign up again to get a fresh link.'}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <ButtonLink to="/login" variant="primary" className="w-full sm:w-auto">
            Log in
          </ButtonLink>
          {problem === 'bad-link' ? (
            <ButtonLink to="/signup" variant="secondary" className="w-full sm:w-auto">
              Sign up again
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { friendlyAuthError } from '@/lib/authMessages'
import { getBrowserClient } from '@/lib/supabase/browser'
import { Button, fieldControlClass, fieldLabelClass } from '@/components/ui'

export function SignInForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  async function resend() {
    setNote(null)
    const { error: resendError } = await getBrowserClient().auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    setNote(
      resendError
        ? friendlyAuthError(resendError, 'Could not send the email.')
        : 'Sent. Open the link in this browser, or open it anywhere and log in here.',
    )
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setNote(null)
    setUnconfirmed(false)
    try {
      const { error: authError } = await getBrowserClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (authError) {
        setUnconfirmed(/email not confirmed/i.test(authError.message))
        setError(friendlyAuthError(authError, 'Could not log in'))
      }
    } catch (err) {
      setError(friendlyAuthError(err, 'Could not log in'))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="auth-email" className={fieldLabelClass}>
        Email
      </label>
      <input
        id="auth-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        spellCheck={false}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={fieldControlClass}
        placeholder="you@example.com"
      />
      <label htmlFor="auth-password" className={fieldLabelClass}>
        Password
      </label>
      <input
        id="auth-password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className={fieldControlClass}
        placeholder="Enter your password…"
      />
      {error ? (
        <p className="text-sm text-blunder-text" role="alert">
          {error}
        </p>
      ) : null}
      {unconfirmed ? (
        <Button type="button" variant="secondary" onClick={() => void resend()}>
          Send the confirmation email again
        </Button>
      ) : null}
      {note ? (
        <p className="text-sm text-muted" role="status">
          {note}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={pending} className="mt-1 w-full">
        {pending ? 'Signing in…' : 'Log in'}
      </Button>
    </form>
  )
}

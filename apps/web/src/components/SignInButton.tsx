import { useState, type FormEvent, type ReactNode } from 'react'
import { useCloudSync } from '../state/CloudSyncContext'
import Dialog from './Dialog'
import LogoMark from './LogoMark'
import PrivacyNote from './PrivacyNote'

// Google's own multicolour "G", unchanged, as its sign-in button guidelines ask.
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** Supabase's email limit reads like a system error; say what to do instead. Anything else is shown as it is. */
function errorText(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err)
  return /rate limit/i.test(message)
    ? 'Too many sign-in emails were sent. Try again in an hour, or continue with Google.'
    : message
}

const fieldClass =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-brand/30'

// 3.86: "Sign in" and its dialog, used by the header (AccountButton) and Settings. Google comes first: it needs no
// email, and Supabase's built-in sender only allows a few per hour (3.85). Email sign-in has no password: the same
// form creates the account the first time.
function SignInButton({ className = 'btn btn-primary' }: { className?: string }) {
  const { signInWithEmail, signInWithGoogle } = useCloudSync()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  function close() {
    setOpen(false)
    setSent(false)
    setError(null)
  }

  async function sendLink(e: FormEvent) {
    e.preventDefault()
    // Enter plus a click (or two clicks) must not send two requests: the second one races the first to create the user.
    if (sending) return
    setError(null)
    setSending(true)
    try {
      await signInWithEmail(email.trim())
      setSent(true)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  async function google() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(errorText(err))
    }
  }

  const header = (title: string, text: ReactNode) => (
    <div className="flex flex-col items-center text-center">
      <LogoMark size={48} />
      <h3 className="mt-4 text-xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-1.5 text-sm text-muted">{text}</p>
    </div>
  )

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={className}>
        Sign in
      </button>
      {open && (
        <Dialog label="Sign in" onClose={close} className="w-[25rem]">
          <div className="relative px-1 pt-3 pb-1 sm:px-3">
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute -top-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-border/40 hover:text-foreground"
            >
              <span aria-hidden="true">✕</span>
            </button>
            {sent ? (
              <div role="status" className="flex flex-col gap-5">
                {header(
                  'Check your email',
                  <>
                    We sent a sign-in link to <strong className="break-all text-foreground">{email.trim()}</strong>. Open it
                    in this same browser to finish signing in.
                  </>,
                )}
                <p className="text-center text-xs text-muted">Can't find it? Look in your spam folder.</p>
                <button type="button" onClick={() => setSent(false)} className="btn h-11 w-full">
                  Use a different email
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {header('Sign in to Living Dex', 'Save your collections and use them on all your devices.')}
                <button type="button" onClick={google} className="btn h-11 w-full gap-3">
                  <GoogleIcon />
                  Continue with Google
                </button>
                <div className="flex items-center gap-3 text-xs text-muted">
                  <span className="h-px flex-1 bg-border" />
                  or
                  <span className="h-px flex-1 bg-border" />
                </div>
                <form onSubmit={sendLink} className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Email
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className={`${fieldClass} font-normal`}
                    />
                  </label>
                  <button type="submit" disabled={sending} className="btn btn-primary h-11 w-full">
                    {sending ? 'Sending…' : 'Continue with email'}
                  </button>
                  <p className="text-center text-xs text-muted">
                    We'll email you a link to sign in. No password needed. New here? This creates your account.
                  </p>
                </form>
                {error && (
                  <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}
                <div className="border-t border-border pt-3">
                  <PrivacyNote />
                </div>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}

export default SignInButton

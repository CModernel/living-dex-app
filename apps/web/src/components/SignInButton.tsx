import { useState, type FormEvent } from 'react'
import { useCloudSync } from '../state/CloudSyncContext'
import Dialog from './Dialog'
import PrivacyNote from './PrivacyNote'

// 3.86: "Sign in" and its dialog, used by the header (AccountButton) and Settings. Google comes first: it needs no
// email, and Supabase's built-in sender only allows a few per hour (3.85).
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
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSending(false)
    }
  }

  async function google() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={className}>
        Sign in
      </button>
      {open && (
        <Dialog label="Sign in" onClose={close} className="w-96">
          <div className="flex flex-col gap-3 text-sm">
            <h3 className="text-base font-semibold">Sign in</h3>
            <p className="text-muted">
              Optional. Back up your collections and use them on other devices. Without an account everything stays on
              this device.
            </p>
            {sent ? (
              <p role="status">Check your email for the sign-in link.</p>
            ) : (
              <>
                <button type="button" onClick={google} className="btn btn-primary w-full">
                  Continue with Google
                </button>
                <p className="text-center text-xs text-muted">or get a link by email, no password needed</p>
                <form onSubmit={sendLink} className="flex flex-wrap gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Email"
                    autoComplete="email"
                    className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                  <button type="submit" disabled={sending} className="btn">
                    {sending ? 'Sending…' : 'Send magic link'}
                  </button>
                </form>
              </>
            )}
            {error && (
              <p role="alert" className="text-xs text-red-500">
                {error}
              </p>
            )}
            <PrivacyNote />
            <div className="dialog-actions">
              <button type="button" onClick={close} className="btn btn-ghost">
                Close
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

export default SignInButton

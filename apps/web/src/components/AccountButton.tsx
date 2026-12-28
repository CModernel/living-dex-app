import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { syncStatusText } from '../lib/syncStatus'
import { useCloudSync } from '../state/CloudSyncContext'
import SignInButton from './SignInButton'

// 3.86: the header's account control. Signed out: "Sign in". Signed in: a menu with the sync state, "Sync now",
// account settings and sign out. Nothing at all when this build has no cloud config (community edition).
function AccountButton() {
  const { configured, ready, session, status, lastSync, syncNow, signOut } = useCloudSync()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])

  if (!configured) return null
  // Holds the space until the session is known, so a signed-in user never sees "Sign in" flash.
  if (!ready) return <span aria-hidden="true" className="btn btn-sm invisible">Sign in</span>
  if (!session) return <SignInButton className="btn btn-sm btn-primary" />

  const email = session.user.email ?? 'your account'
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Account: ${email}`}
        aria-expanded={open}
        title={email}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-brand text-xs font-semibold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {email.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div role="group" aria-label="Account menu" className="menu-panel text-sm sm:w-64">
          <p className="truncate px-2 pt-1 font-medium" title={email}>
            {email}
          </p>
          <p role="status" className="px-2 pb-1 text-xs text-muted">
            {syncStatusText(status, lastSync)}
          </p>
          <button type="button" onClick={syncNow} disabled={status.kind === 'syncing'} className="btn btn-sm">
            {status.kind === 'syncing' ? 'Syncing…' : 'Sync now'}
          </button>
          <Link to="/settings" onClick={() => setOpen(false)} className="btn btn-sm">
            Account settings
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              void signOut()
            }}
            className="btn btn-sm btn-ghost"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default AccountButton

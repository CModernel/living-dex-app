import { useState } from 'react'
import { useCloudSync } from '../state/CloudSyncContext'
import ConfirmDialog from './ConfirmDialog'
import PrivacyNote from './PrivacyNote'
import SignInButton from './SignInButton'

const CONFIRM_WORD = 'DELETE'

// Account data in Settings: export, delete, privacy (3.44). Signing in and out and the sync state live in the header
// (AccountButton, 3.86). Not rendered at all when this build has no cloud config.
function CloudSection({ onExport }: { onExport?: () => void }) {
  const { configured, ready, session, deleteAccount } = useCloudSync()
  const [deleting, setDeleting] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  if (!configured) return null

  async function confirmDelete() {
    setDeleteError(null)
    try {
      await deleteAccount()
      setDeleting(false)
      setConfirmText('')
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <section aria-label="Account" className="mt-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-1 text-sm font-semibold">Account</h2>
      {!ready ? (
        <p className="text-xs text-muted">Loading…</p>
      ) : session ? (
        <div className="flex flex-col gap-2 text-sm">
          <p>
            Signed in as <strong>{session.user.email ?? 'your account'}</strong>
          </p>
          <p className="text-xs text-muted">
            Your collections sync automatically while you are signed in: changes go up a couple of seconds after you
            make them and come down when you open the app. Changes made offline are sent when you are back online.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onExport && (
              <button type="button" onClick={onExport} className="btn btn-sm">
                Export a backup
              </button>
            )}
            <button type="button" onClick={() => setDeleting(true)} className="btn btn-sm btn-ghost text-red-600 hover:text-red-700">
              Delete account…
            </button>
          </div>
          <PrivacyNote />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <p className="text-xs text-muted">
            Optional. Sign in to back up your collections and use them on other devices.
          </p>
          <SignInButton className="btn btn-sm" />
        </div>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete your account?"
          icon="⚠️"
          danger
          confirmLabel="Delete account"
          confirmDisabled={confirmText !== CONFIRM_WORD}
          onCancel={() => {
            setDeleting(false)
            setConfirmText('')
            setDeleteError(null)
          }}
          onConfirm={confirmDelete}
        >
          <p>
            This deletes your account and the collections stored in the cloud. The collections on this device stay
            here. This can't be undone.
          </p>
          {onExport && (
            <button type="button" onClick={onExport} className="btn btn-sm mt-2">
              Export a backup first
            </button>
          )}
          <label className="mt-3 block text-xs">
            Type {CONFIRM_WORD} to confirm
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>
          {deleteError && (
            <p role="alert" className="mt-2 text-xs text-red-500">
              Could not delete the account: {deleteError}
            </p>
          )}
        </ConfirmDialog>
      )}
    </section>
  )
}

export default CloudSection

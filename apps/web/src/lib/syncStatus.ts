import type { SyncStatus } from '../state/CloudSyncContext'

/** One plain sentence about the sync state, for the account menu. */
export function syncStatusText(status: SyncStatus, lastSync: string | null): string {
  if (status.kind === 'error') return `Sync failed: ${status.message}. Retrying automatically.`
  if (status.kind === 'offline') return 'Offline: changes will sync when you are back online.'
  return lastSync ? `Last synced ${new Date(lastSync).toLocaleString()}` : 'Not synced yet on this device.'
}

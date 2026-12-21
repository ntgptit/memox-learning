import type { SyncPhase } from '@/infrastructure/powersync/sync-snapshot'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

import type { AppSyncState } from '../providers/sync-context'

const STATUS_OF_PHASE: Readonly<Record<SyncPhase, SyncStatus>> = {
  synced: 'synced',
  syncing: 'syncing',
  connecting: 'syncing',
  offline: 'offline',
  error: 'error',
  localOnly: 'localOnly',
}

export function syncStatusOf(state: AppSyncState, phase: SyncPhase | null, online: boolean): SyncStatus | undefined {
  if (state.status === 'idle') return undefined
  if (state.status === 'starting') return 'syncing'
  if (state.status === 'failed') return 'error'
  if (!state.cloudSync) return 'localOnly'
  const status = phase === null ? 'syncing' : STATUS_OF_PHASE[phase]
  if (!online && status !== 'synced' && status !== 'localOnly') return 'offline'
  return status
}

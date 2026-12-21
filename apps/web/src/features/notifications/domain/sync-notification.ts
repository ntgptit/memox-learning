import type { SyncStatus } from '@/shared/ui/app/sync-status'
import { SYNC_STATUS_META } from '@/shared/ui/app/sync-status-meta'

export function syncIsNotification(status: SyncStatus | undefined): status is SyncStatus {
  return status !== undefined && SYNC_STATUS_META[status].attention
}

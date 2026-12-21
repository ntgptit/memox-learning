import { CircleCheckIcon, HardDriveIcon, RefreshCwIcon, TriangleAlertIcon, WifiOffIcon, type LucideIcon } from 'lucide-react'

import type { SyncStatus } from '@/shared/ui/app/sync-status'

type SyncStatusTone = 'success' | 'primary' | 'neutral' | 'error'

interface SyncStatusMeta {
  icon: LucideIcon
  tone: SyncStatusTone
  attention: boolean
}

export const SYNC_STATUS_META: Readonly<Record<SyncStatus, SyncStatusMeta>> = {
  synced: { icon: CircleCheckIcon, tone: 'success', attention: false },
  syncing: { icon: RefreshCwIcon, tone: 'primary', attention: false },
  offline: { icon: WifiOffIcon, tone: 'neutral', attention: true },
  localOnly: { icon: HardDriveIcon, tone: 'neutral', attention: false },
  error: { icon: TriangleAlertIcon, tone: 'error', attention: true },
}

import { useEffect, useState } from 'react'

import { SYNC_STATUS_META } from '@/shared/ui/app/sync-status-meta'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

export const NOTICE_SETTLE_MS = 5000

export function useSettledNotice(status: SyncStatus | undefined, settleMs = NOTICE_SETTLE_MS): SyncStatus | undefined {
  const attention = status !== undefined && SYNC_STATUS_META[status].attention ? status : undefined
  const [settled, setSettled] = useState<SyncStatus | undefined>(undefined)
  useEffect(() => {
    if (attention === undefined) return
    const timer = setTimeout(() => setSettled(attention), settleMs)
    return () => {
      clearTimeout(timer)
      setSettled(undefined)
    }
  }, [attention, settleMs])
  return attention === undefined ? undefined : settled === attention ? settled : undefined
}

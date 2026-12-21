import { useEffect, useRef, useState } from 'react'

import { createSyncWatchdog } from '@/infrastructure/powersync/sync-watchdog'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'
import { useStudyFocusStore } from '@/shared/stores/study-focus-store'

import { useAppSync } from './sync-context'

const log = createLogger('sync-watchdog')
const STUCK_TOAST_ID = 'sync-stuck'

export function SyncWatchdog() {
  const t = useT()
  const toast = useToast()
  const { state } = useAppSync()
  const database = state.status === 'ready' && state.cloudSync ? state.database : null
  const reconnect = state.status === 'ready' ? state.reconnect : null
  const studying = useStudyFocusStore((store) => store.studying)
  const [stuck, setStuck] = useState(false)

  const latest = useRef({ t, toast, reconnect })
  useEffect(() => {
    latest.current = { t, toast, reconnect }
  })

  useEffect(() => {
    if (database === null) return
    const controller = new AbortController()
    const watchdog = createSyncWatchdog()
    void (async () => {
      const { watchSyncSnapshot } = await import('./sync-runtime')
      for await (const snapshot of watchSyncSnapshot(database, { signal: controller.signal })) {
        const action = watchdog.next({
          phase: snapshot.phase,
          connectionFailed: snapshot.connectionError !== null,
          rejected: snapshot.hasRejectedChange,
          online: navigator.onLine,
        })
        const { reconnect: restart } = latest.current
        if (snapshot.phase === 'synced') setStuck(false)
        if (action === 'reconnect' && restart !== null) {
          log.warn('sync keeps failing; reconnecting')
          restart().catch((error: unknown) => log.warn('reconnecting the sync failed', error))
        }
        if (action === 'suggestReload') {
          log.warn('sync still failing after a reconnect; suggesting a reload')
          setStuck(true)
        }
      }
    })().catch((error: unknown) => {
      if (!controller.signal.aborted) log.warn('watching the sync status for failures stopped', error)
    })
    return () => controller.abort()
  }, [database])

  useEffect(() => {
    const { t: translate, toast: toasts } = latest.current
    if (!stuck || studying) {
      toasts.close(STUCK_TOAST_ID)
      return
    }
    toasts.add({
      id: STUCK_TOAST_ID,
      title: translate('sync.stuck.title'),
      description: translate('sync.stuck.body'),
      type: 'info',
      timeout: 0,
      actionProps: { children: translate('sync.stuck.reload'), onClick: () => window.location.reload() },
    })
  }, [stuck, studying])

  return null
}

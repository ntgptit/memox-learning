import { useEffect, useRef, useState } from 'react'

import { parseAppConfig } from '@/infrastructure/env'
import { createSyncDiagnostics, type SyncDiagnostics } from '@/infrastructure/powersync/sync-diagnostics'
import type { SyncSnapshot } from '@/infrastructure/powersync/sync-snapshot'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { createLogger } from '@/shared/logging/logger'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

import { useAppSync } from '../providers/sync-context'

import { decideSyncLog, INITIAL_SYNC_LOG_MEMORY } from './sync-log-policy'
import { syncStatusOf } from './sync-status-of'
import { useSettledNotice } from './use-settled-notice'

const log = createLogger('sync-indicator')

function diagnosticsOf(): SyncDiagnostics | null {
  const supabase = getSupabaseClient()
  if (supabase === null) return null
  const { supabaseUrl, powerSyncUrl } = parseAppConfig(import.meta.env)
  const targets = [
    ...(powerSyncUrl === undefined ? [] : [{ name: 'powersync', url: `${powerSyncUrl}/probes/liveness` }]),
    { name: 'supabase', url: `${supabaseUrl}/auth/v1/health` },
  ]
  return createSyncDiagnostics({
    targets,
    tokenExpiresAt: async () => {
      const expiresAt = (await supabase.auth.getSession()).data.session?.expires_at
      return expiresAt === undefined ? null : new Date(expiresAt * 1000)
    },
  })
}

export interface FrameSync {
  status: SyncStatus | undefined
  notice: SyncStatus | undefined
  pendingChanges: number
  lastSyncedAt: Date | null
}

export function useFrameSync(): FrameSync {
  const { state } = useAppSync()
  const online = useOnlineStatus()
  const [snapshot, setSnapshot] = useState<SyncSnapshot | null>(null)
  const database = state.status === 'ready' && state.cloudSync ? state.database : null

  const hiddenRef = useRef(false)
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenRef.current = true
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (database === null) return
    const controller = new AbortController()
    let memory = INITIAL_SYNC_LOG_MEMORY
    let diagnostics: SyncDiagnostics | null | undefined
    const write = async (snapshot: SyncSnapshot, runtime: typeof import('../providers/sync-runtime')) => {
      const pageWasHidden = hiddenRef.current
      const next = decideSyncLog(memory, snapshot, { now: Date.now(), uploaded: runtime.hasUploadActivity(database), pageWasHidden })
      memory = next.memory
      const { decision } = next
      if (decision.kind === 'success') {
        hiddenRef.current = false
        const report = await runtime.readSyncReport(database, runtime.REPORTED_TABLES)
        log.info(`sync succeeded: ${report.message}`, report.details)
      } else if (decision.kind === 'failure') {
        diagnostics ??= diagnosticsOf()
        const facts = diagnostics === null ? '' : `\n${await diagnostics.describe()}`
        log.warn(decision.message, `${decision.detail}${facts}`)
      }
    }
    void (async () => {
      const runtime = await import('../providers/sync-runtime')
      for await (const snapshot of runtime.watchSyncSnapshot(database, { signal: controller.signal })) {
        setSnapshot(snapshot)
        write(snapshot, runtime).catch((error: unknown) => log.debug('writing the sync line failed', error))
      }
    })().catch((error: unknown) => log.warn('watching the sync status failed', error))
    return () => {
      controller.abort()
      setSnapshot(null)
    }
  }, [database])

  const live = database === null ? null : snapshot
  const status = syncStatusOf(state, live?.phase ?? null, online)
  const notice = useSettledNotice(status)
  return { status, notice, pendingChanges: live?.pendingChanges ?? 0, lastSyncedAt: live?.lastSyncedAt ?? null }
}

import { clearReadCache } from '@/shared/hooks/use-live-read'
import { PowerSyncContext } from '@powersync/react'
import type { PowerSyncDatabase } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { useAuth } from '@/features/auth'
import { clearSupportDraft } from '@/features/support'
import { parseAppConfig } from '@/infrastructure/env'
import { disablePushWithin, pushRegistration, SIGN_OUT_PUSH_TIMEOUT_MS } from '@/infrastructure/push/push-registration'
import { browserOwnerStore, browserPageVisibility, startSync, stopSync, type StartedSync, type SyncLifecycleDeps } from '@/infrastructure/powersync/sync-lifecycle'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

import { exposeDatabaseForE2E } from './e2e-hooks'
import { AppSyncContext, type AppSyncContextValue, type AppSyncState } from './sync-context'

const log = createLogger('app-sync')
const owner = browserOwnerStore()
const VISIBILITY = browserPageVisibility()

const loadRuntime = () => import('./sync-runtime')

function lifecycleDeps(supabase: SupabaseClient): SyncLifecycleDeps<PowerSyncDatabase> {
  const { powerSyncUrl } = parseAppConfig(import.meta.env)
  return {
    createDatabase: async () => (await loadRuntime()).createPowerSyncDatabase(),
    createConnector: async () => (powerSyncUrl === undefined ? null : new (await loadRuntime()).SupabaseConnector(supabase, powerSyncUrl)),
    initializeAccount: async () => {
      const { error } = await supabase.rpc('fc_accounts_initialize_my_account')
      if (error) throw error
    },
    owner,
    logger: log,
    visibility: VISIBILITY,
  }
}

interface Session {
  userId: string
  started: Promise<StartedSync<PowerSyncDatabase>>
}

type Settled = { userId: string; result: StartedSync<PowerSyncDatabase> | 'failed' }

export function AppSyncProvider({ children }: { children: ReactNode }) {
  const { state: auth, service } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const sessionRef = useRef<Session | null>(null)
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    const current = sessionRef.current
    if (current !== null && current.userId === userId) return
    if (current !== null) {
      sessionRef.current = null
      clearReadCache()
      void current.started
        .then((result) => {
          result.release()
          return result.database.close()
        }).catch((error: unknown) => log.warn('closing the previous database failed', error))
    }
    const supabase = getSupabaseClient()
    if (userId === null || supabase === null) return

    const started = startSync(lifecycleDeps(supabase), userId)
    const session: Session = { userId, started }
    sessionRef.current = session
    started.then(
      (result) => {
        if (sessionRef.current === session) setSettled({ userId, result })
      },
      (error: unknown) => {
        log.error('opening the local database failed', error)
        if (sessionRef.current === session) setSettled({ userId, result: 'failed' })
      },
    )
  }, [userId])

  const state = useMemo<AppSyncState>(() => {
    if (userId === null) return { status: 'idle' }
    if (settled === null || settled.userId !== userId) return { status: 'starting' }
    if (settled.result === 'failed') return { status: 'failed' }
    return { status: 'ready', database: settled.result.database, cloudSync: settled.result.cloudSync, reconnect: settled.result.reconnect }
  }, [settled, userId])

  const readyDatabase = state.status === 'ready' ? state.database : null
  useEffect(() => exposeDatabaseForE2E(readyDatabase), [readyDatabase])

  const pendingChangeCount = useCallback(async () => {
    if (state.status !== 'ready') return 0
    return (await loadRuntime()).createUploadQueue(state.database).pendingCount()
  }, [state])

  const signOut = useCallback(async () => {
    const session = sessionRef.current
    sessionRef.current = null
    setSettled(null)
    clearReadCache()
    if (userId !== null) clearSupportDraft(userId)
    await disablePushWithin(pushRegistration, SIGN_OUT_PUSH_TIMEOUT_MS, log)
    if (session !== null) {
      try {
        const { database, release } = await session.started
        release()
        await stopSync(database, owner)
      } catch (error) {
        log.error('clearing the local database on sign-out failed', error)
      }
    }
    await service?.signOut()
  }, [service, userId])

  const value = useMemo<AppSyncContextValue>(() => ({ state, pendingChangeCount, signOut }), [state, pendingChangeCount, signOut])

  return (
    <AppSyncContext.Provider value={value}>
      <PowerSyncContext.Provider value={state.status === 'ready' ? state.database : null}>{children}</PowerSyncContext.Provider>
    </AppSyncContext.Provider>
  )
}

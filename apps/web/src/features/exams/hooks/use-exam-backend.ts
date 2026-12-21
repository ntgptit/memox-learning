import { createContext, use, useMemo } from 'react'

import { useAuth } from '@/features/auth'
import { registerAssignmentAttempt } from '@/features/classes'
import { EXAM_CONTENT_STREAM } from '@/infrastructure/powersync/sync-stream-names'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useSyncStreams } from '@/infrastructure/powersync/sync-streams'
import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { createDeviceExamBackend, createServerExamBackend, EXAM_TABLES, type ExamBackend } from '../data/exam-backend'
import { createServerClock } from '../domain/server-clock'


export const PASSING_CONTENT_TTL_SECONDS = 24 * 60 * 60
export const KEPT_CONTENT_TTL_SECONDS = 365 * 24 * 60 * 60

const sessionServerClock = createServerClock(() => performance.now())

const deviceBackends = new WeakMap<object, { hasStreams: boolean; userId: string; backend: ExamBackend }>()

export const ExamBackendContext = createContext<ExamBackend | null>(null)

export function useDeviceExamBackend(): ExamBackend | null {
  const database = useLocalDatabase()
  const streams = useSyncStreams()
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.session.user.id : null
  return useMemo(() => {
    if (database === null || userId === null) return null
    const shared = deviceBackends.get(database)
    if (shared !== undefined && shared.hasStreams === (streams !== null) && shared.userId === userId) return shared.backend
    const backend = createDeviceExamBackend({
      database,
      userId,
      fetchContent:
        streams === null ? undefined : (versionId) => streams.fetch(EXAM_CONTENT_STREAM, { version_id: versionId }, PASSING_CONTENT_TTL_SECONDS, AbortSignal.timeout(30_000)),
      registerAttempt: (attemptId, assignmentId) => {
        const client = getSupabaseClient()
        return client === null ? Promise.reject(new Error('no Supabase client')) : registerAssignmentAttempt(client, attemptId, assignmentId)
      },
      serverClock: sessionServerClock,
      watch: (onChange) => {
        const controller = new AbortController()
        const stop = database.onChangeWithCallback({ onChange }, { tables: [...EXAM_TABLES], throttleMs: 100, signal: controller.signal })
        return () => {
          controller.abort()
          stop()
        }
      },
    })
    deviceBackends.set(database, { hasStreams: streams !== null, userId, backend })
    return backend
  }, [database, streams, userId])
}

export function useServerExamBackend(): ExamBackend | null {
  const client = getSupabaseClient()
  return useMemo(() => (client === null ? null : createServerExamBackend(client)), [client])
}

export function useExamBackend(): ExamBackend | null {
  const provided = use(ExamBackendContext)
  const device = useDeviceExamBackend()
  return provided ?? device
}

import { useCallback, useEffect, useMemo, useState } from 'react'

import { cachedRemoteRead, rememberRemoteRead } from '@/shared/hooks/remote-read-cache'
import { createLogger } from '@/shared/logging/logger'

import type { ExamBackend } from '../data/exam-backend'
import { useExamBackend } from './use-exam-backend'

const log = createLogger('exam-read')

const LOADING = { status: 'loading' } as const

export type ExamRead<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T }
export type ExamListState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; rows: T[] }

export function useExamRead<T>(read: (backend: ExamBackend) => Promise<T>, what: string): { state: ExamRead<T>; reload: () => void } {
  const backend = useExamBackend()
  const [result, setResult] = useState<{ read: unknown; backend: ExamBackend; state: ExamRead<T> } | null>(null)
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    if (backend === null) return
    const controller = new AbortController()
    const runs = { latest: 0 }
    const refresh = () => {
      runs.latest += 1
      const run = runs.latest
      const current = () => !controller.signal.aborted && run === runs.latest
      read(backend).then(
        (value) => {
          if (current()) setResult({ read, backend, state: rememberRemoteRead(backend, read, value) })
        },
        (error: unknown) => {
          log.warn(`reading ${what} failed`, error)
          if (current()) setResult({ read, backend, state: { status: 'error' } })
        },
      )
    }
    refresh()
    const stop = backend.watch?.(refresh)
    return () => {
      controller.abort()
      stop?.()
    }
  }, [backend, read, reloads, what])

  const reload = useCallback(() => setReloads((count) => count + 1), [])
  const state: ExamRead<T> = result === null || result.backend !== backend || result.read !== read ? (cachedRemoteRead<T>(backend, read) ?? LOADING) : result.state
  return { state, reload }
}

export function useExamList<T>(read: (backend: ExamBackend) => Promise<T[]>): { state: ExamListState<T>; reload: () => void } {
  const { state: raw, reload } = useExamRead(read, 'the list')
  const state = useMemo<ExamListState<T>>(() => (raw.status === 'ready' ? { status: 'ready', rows: raw.value } : raw), [raw])
  return { state, reload }
}

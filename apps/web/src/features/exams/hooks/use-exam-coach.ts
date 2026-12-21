import { useCallback, useEffect, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { coachHasRoom, CoachRequestError, fetchCoachQuota, requestCoachExplanation, type CoachErrorCode, type CoachExplanation, type CoachLocale, type CoachQuota } from '../data/exam-coach'

export type CoachEntry =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; explanation: CoachExplanation }
  | { status: 'error'; code: CoachErrorCode }

export interface ExamCoach {
  quota: CoachQuota | null
  quotaStatus: 'loading' | 'error' | 'ready'
  canAsk: boolean
  entryOf: (questionRef: string) => CoachEntry
  explain: (questionRef: string) => Promise<CoachEntry>
  reloadQuota: () => void
}

const IDLE: CoachEntry = { status: 'idle' }

function codeOf(error: unknown): CoachErrorCode {
  return error instanceof CoachRequestError ? error.code : 'internal'
}

export function useExamCoach(attemptId: string | null, locale: CoachLocale): ExamCoach {
  const quotaRead = useServerRead(fetchCoachQuota, 'the exam coach quota', attemptId !== null)
  const [latestQuota, setLatestQuota] = useState<CoachQuota | null>(null)
  const [entries, setEntries] = useState<Readonly<Record<string, CoachEntry>>>({})
  const inFlight = useRef(new Set<string>())
  const requestSeq = useRef(0)
  const quotaSeq = useRef(0)
  const scope = `${attemptId ?? ''}:${locale}`
  const liveScope = useRef(scope)
  useEffect(() => {
    liveScope.current = scope
  }, [scope])
  const [entriesScope, setEntriesScope] = useState(scope)
  if (entriesScope !== scope) {
    setEntriesScope(scope)
    setEntries({})
  }

  const quota = latestQuota ?? (quotaRead.state.status === 'ready' ? quotaRead.state.value : null)
  const entryOf = useCallback((questionRef: string) => entries[`${scope}:${questionRef}`] ?? IDLE, [entries, scope])
  const reloadQuotaRead = quotaRead.reload
  const reloadQuota = useCallback(() => {
    quotaSeq.current = requestSeq.current
    setLatestQuota(null)
    reloadQuotaRead()
  }, [reloadQuotaRead])

  const explain = useCallback(
    async (questionRef: string): Promise<CoachEntry> => {
      const key = `${scope}:${questionRef}`
      const client = getSupabaseClient()
      if (attemptId === null || client === null) return { status: 'error', code: 'unreachable' }
      if (inFlight.current.has(key)) return { status: 'loading' }
      inFlight.current.add(key)
      requestSeq.current += 1
      const seq = requestSeq.current
      setEntries((current) => ({ ...current, [key]: { status: 'loading' } }))
      let entry: CoachEntry
      try {
        const explanation = await requestCoachExplanation(client, { attemptId, questionRef, locale })
        if (liveScope.current === scope && seq > quotaSeq.current) {
          quotaSeq.current = seq
          setLatestQuota(explanation.quota)
        }
        entry = { status: 'ready', explanation }
      } catch (error) {
        entry = { status: 'error', code: codeOf(error) }
      } finally {
        inFlight.current.delete(key)
      }
      if (liveScope.current !== scope) return entry
      setEntries((current) => ({ ...current, [key]: entry }))
      if (entry.status === 'error' && entry.code === 'quota_exceeded' && seq >= quotaSeq.current) reloadQuota()
      return entry
    },
    [attemptId, locale, scope, reloadQuota],
  )

  return {
    quota,
    quotaStatus: quota !== null ? 'ready' : quotaRead.state.status === 'error' ? 'error' : 'loading',
    canAsk: quota === null || coachHasRoom(quota),
    entryOf,
    explain,
    reloadQuota,
  }
}

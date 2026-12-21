import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { getArenaStandings, joinArenaEvent, listArenaEvents, submitArenaEntry, type ArenaEvent, type ArenaJoinOptions, type ArenaStandings, type ArenaSubmitted } from '../data/exam-arena'
import { buildArenaCertificateData, formatPercentileSummary, type ArenaCertificateData, type PercentileSummary } from '../domain/exam-arena'

export type ArenaAction = 'idle' | 'joining' | 'submitting'

export interface ExamArena {
  status: 'loading' | 'error' | 'ready'
  events: readonly ArenaEvent[]
  event: ArenaEvent | null
  standingsStatus: 'idle' | 'loading' | 'error' | 'ready'
  standings: ArenaStandings | null
  summary: PercentileSummary | null
  certificate: ArenaCertificateData | null
  action: ArenaAction
  failed: boolean
  join: (options?: ArenaJoinOptions) => Promise<boolean>
  submit: (attemptId: string) => Promise<ArenaSubmitted | null>
  reload: () => void
}

const NO_EVENTS: readonly ArenaEvent[] = []
const NO_STANDINGS = (): Promise<ArenaStandings | null> => Promise.resolve(null)

export function useExamArena(eventId: string | null): ExamArena {
  const events = useServerRead(listArenaEvents, 'the arena events')
  const readStandings = useMemo(() => (eventId === null ? NO_STANDINGS : (client: SupabaseClient) => getArenaStandings(client, eventId)), [eventId])
  const standingsRead = useServerRead(readStandings, 'the arena standings', eventId !== null)
  const [action, setAction] = useState<ArenaAction>('idle')
  const [failedEventId, setFailedEventId] = useState<string | null>(null)
  const failed = eventId !== null && failedEventId === eventId

  const list = events.state.status === 'ready' ? events.state.value : NO_EVENTS
  const event = list.find((candidate) => candidate.id === eventId) ?? null
  const loadedStandings = standingsRead.state.status === 'ready' ? standingsRead.state.value : null
  const standings = eventId !== null && loadedStandings?.eventId === eventId ? loadedStandings : null
  const standingsStatus = eventId === null ? 'idle' : standings !== null ? 'ready' : standingsRead.state.status === 'error' ? 'error' : 'loading'

  const summary = useMemo(() => formatPercentileSummary(standings?.myPercentile ?? null), [standings])
  const certificate = useMemo(() => {
    if (event === null || standings === null) return null
    const mine = standings.myEntry
    return buildArenaCertificateData({
      eventTitle: event.title,
      examTitle: event.examTitle,
      displayName: mine?.publicOptIn === true ? mine.displayName : null,
      totalScore: mine?.totalScore ?? null,
      maxScore: mine?.maxScore ?? standings.maxScore,
      rank: standings.myRank,
      participantCount: standings.submittedCount,
      percentile: standings.myPercentile,
      submittedAt: mine?.submittedAt ?? null,
    })
  }, [event, standings])

  const reloadEvents = events.reload
  const reloadStandings = standingsRead.reload
  const reload = useCallback(() => {
    reloadEvents()
    reloadStandings()
  }, [reloadEvents, reloadStandings])

  const join = useCallback(
    async (options: ArenaJoinOptions = {}): Promise<boolean> => {
      const client = getSupabaseClient()
      if (eventId === null || client === null) return false
      setAction('joining')
      setFailedEventId(null)
      try {
        await joinArenaEvent(client, eventId, options)
        reload()
        return true
      } catch {
        setFailedEventId(eventId)
        return false
      } finally {
        setAction('idle')
      }
    },
    [eventId, reload],
  )

  const submit = useCallback(
    async (attemptId: string): Promise<ArenaSubmitted | null> => {
      const client = getSupabaseClient()
      if (eventId === null || client === null) return null
      setAction('submitting')
      setFailedEventId(null)
      try {
        const submitted = await submitArenaEntry(client, eventId, attemptId)
        reload()
        return submitted
      } catch {
        setFailedEventId(eventId)
        return null
      } finally {
        setAction('idle')
      }
    },
    [eventId, reload],
  )

  return {
    status: events.state.status,
    events: list,
    event,
    standingsStatus,
    standings,
    summary,
    certificate,
    action,
    failed,
    join,
    submit,
    reload,
  }
}

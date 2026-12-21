import { useCallback, useEffect, useMemo, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { ARENA_DISPLAY_NAME_MAX_LENGTH } from '../data/exam-arena'
import type { ExamBackend } from '../data/exam-backend'
import type { AttemptRow } from '../data/exam-catalogue'
import { arenaAdmissibleAttempts, arenaPhase } from '../domain/exam-arena'
import { useExamArena } from '../hooks/use-exam-arena'
import { useExamRead } from '../hooks/use-exam-read'
import { ExamArenaView, type ArenaEligibleAttempt } from '../ui/exam-arena-view'

export interface ExamArenaScreenProps {
  initialEventId?: string | null
}

export function ExamArenaScreen({ initialEventId = null }: ExamArenaScreenProps) {
  const online = useOnlineStatus()
  const [chosenEventId, setChosenEventId] = useState<string | null>(initialEventId)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const initialArena = useExamArena(chosenEventId)
  const fallbackEventId = useMemo(() => {
    if (initialEventId !== null && initialArena.events.some((item) => item.id === initialEventId)) return initialEventId
    const live = initialArena.events.find((item) => item.status === 'live')
    return live?.id ?? initialArena.events[0]?.id ?? null
  }, [initialEventId, initialArena.events])

  if (chosenEventId === null && fallbackEventId !== null) setChosenEventId(fallbackEventId)

  const selectedExamId = initialArena.event?.examId ?? null
  const readAttempts = useCallback(
    (backend: ExamBackend): Promise<AttemptRow[]> => (selectedExamId === null ? Promise.resolve([]) : backend.listMyAttempts({ examId: selectedExamId })),
    [selectedExamId],
  )
  const attemptsRead = useExamRead(readAttempts, 'arena eligible attempts')

  const eligibleAttempts: readonly ArenaEligibleAttempt[] = useMemo(() => {
    if (attemptsRead.state.status !== 'ready' || initialArena.event === null) return []
    return arenaAdmissibleAttempts(attemptsRead.state.value, initialArena.event)
      .filter((row) => row.submittedAt !== null)
      .map((row) => ({
        attemptId: row.attemptId,
        submittedAt: row.submittedAt!,
        totalScore: row.totalScore,
        maxScore: row.maxScore,
      }))
  }, [attemptsRead.state, initialArena.event])

  const now = useMemo(() => new Date(nowMs), [nowMs])
  const phase = useMemo(() => (initialArena.event === null ? null : arenaPhase(initialArena.event, now)), [initialArena.event, now])

  return (
    <ExamArenaView
      status={initialArena.status}
      online={online}
      events={initialArena.events}
      selectedEvent={initialArena.event}
      phase={phase}
      standingsStatus={initialArena.standingsStatus}
      standings={initialArena.standings}
      summary={initialArena.summary}
      certificate={initialArena.certificate}
      eligibleAttempts={eligibleAttempts}
      action={initialArena.action}
      failed={initialArena.failed}
      maxDisplayNameLength={ARENA_DISPLAY_NAME_MAX_LENGTH}
      onSelectEvent={setChosenEventId}
      onJoin={initialArena.join}
      onSubmitAttempt={initialArena.submit}
      onRetry={initialArena.reload}
    />
  )
}

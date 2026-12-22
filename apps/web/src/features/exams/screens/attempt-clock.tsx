import { useLayoutEffect, useEffect, type RefObject } from 'react'
import { useStore, type StoreApi } from 'zustand'

import { useT } from '@/shared/hooks/use-t'

import { formatClock } from '../domain/exam-clock'
import { useAttemptTimer, type AttemptTimerInput, type TimerDisplay, type TimerStatus } from '../hooks/use-attempt-timer'
import { AttemptClockChip } from '../ui/exam-attempt-bars'

export interface ClockFace {
  display: TimerDisplay | null
}

export interface AttemptTickerProps extends AttemptTimerInput {
  face: StoreApi<ClockFace>
  onStatus: (status: TimerStatus) => void
  saveNowRef: RefObject<() => Promise<void> | void>
}

export function AttemptTicker({ face, onStatus, saveNowRef, ...input }: AttemptTickerProps) {
  const { display, timedOut, timeUp, warningMs, saveActiveTimeNow } = useAttemptTimer(input)
  useLayoutEffect(() => {
    face.setState({ display })
    saveNowRef.current = saveActiveTimeNow
  })
  useEffect(() => onStatus({ timedOut, timeUp, warningMs }), [onStatus, timedOut, timeUp, warningMs])
  return null
}

export function AttemptClock({ face }: { face: StoreApi<ClockFace> }) {
  const t = useT()
  const display = useStore(face, (state) => state.display)
  if (display === null) return null
  if (display.kind === 'untimed') return <AttemptClockChip text={t('exam.attempt.untimed')} label={t('exam.attempt.untimed')} urgency="normal" />
  if (display.kind === 'overtime') return <AttemptClockChip text={`+${formatClock(display.ms)}`} label={t('exam.attempt.overtime')} urgency="last" />
  return <AttemptClockChip text={formatClock(display.ms, 'up')} label={t('exam.attempt.timeLeft')} urgency={display.urgency} />
}

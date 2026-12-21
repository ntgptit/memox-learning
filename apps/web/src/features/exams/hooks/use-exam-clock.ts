import { useEffect, useRef, useState } from 'react'

import { crossedWarning, remainingMs } from '../domain/exam-clock'

export interface ExamClock {
  remainingMs: number | null
  warningMs: number | null
}

export function useExamClock(
  deadlineAt: string | null,
  offsetMs: number,
  running: boolean,
  onTimeUp: () => void,
  paused = false,
  onPauseEnd?: (deltaMs: number) => void,
): ExamClock {
  const [clock, setClock] = useState<ExamClock>({ remainingMs: null, warningMs: null })
  const onTimeUpRef = useRef(onTimeUp)
  const onPauseEndRef = useRef(onPauseEnd)
  const extraMsRef = useRef(0)
  const pausedAtRef = useRef<number | null>(null)
  const deadlineKeyRef = useRef<string | null>(deadlineAt)
  useEffect(() => {
    onTimeUpRef.current = onTimeUp
    onPauseEndRef.current = onPauseEnd
  })

  useEffect(() => {
    if (deadlineKeyRef.current !== deadlineAt) {
      deadlineKeyRef.current = deadlineAt
      extraMsRef.current = 0
      pausedAtRef.current = null
    }
    if (deadlineAt === null || !running) {
      pausedAtRef.current = null
      return
    }
    if (paused) {
      if (pausedAtRef.current === null) pausedAtRef.current = Date.now()
      const frozen = remainingMs(deadlineAt, offsetMs - extraMsRef.current, pausedAtRef.current)
      setClock((before) => ({ remainingMs: frozen, warningMs: before.warningMs }))
      return
    }
    if (pausedAtRef.current !== null) {
      const deltaMs = Math.max(0, Date.now() - pausedAtRef.current)
      pausedAtRef.current = null
      if (deltaMs > 0 && onPauseEndRef.current !== undefined) {
        extraMsRef.current += deltaMs
        onPauseEndRef.current(deltaMs)
      }
    }
    const effectiveOffset = offsetMs - extraMsRef.current
    const run = { previous: remainingMs(deadlineAt, effectiveOffset, Date.now()), fired: false }
    const tick = () => {
      const current = remainingMs(deadlineAt, effectiveOffset, Date.now())
      const warning = crossedWarning(run.previous, current)
      run.previous = current
      setClock((before) => ({ remainingMs: current, warningMs: warning ?? before.warningMs }))
      if (current <= 0 && !run.fired) {
        run.fired = true
        onTimeUpRef.current()
      }
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [deadlineAt, offsetMs, running, paused])

  return deadlineAt === null ? { remainingMs: null, warningMs: null } : clock
}

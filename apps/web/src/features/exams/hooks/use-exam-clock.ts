import { useEffect, useRef, useState } from 'react'

import { crossedWarning, remainingMs } from '../domain/exam-clock'

const PAUSE_REPORT_MS = 4_000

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
  onPaused?: (deltaMs: number) => void,
): ExamClock {
  const [clock, setClock] = useState<ExamClock>({ remainingMs: null, warningMs: null })
  const onTimeUpRef = useRef(onTimeUp)
  const onPausedRef = useRef(onPaused)
  const extraMsRef = useRef(0)
  const pausedAtRef = useRef<number | null>(null)
  const deadlineKeyRef = useRef<string | null>(deadlineAt)
  useEffect(() => {
    onTimeUpRef.current = onTimeUp
    onPausedRef.current = onPaused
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
    const reportPause = (next: number | null) => {
      const deltaMs = pausedAtRef.current === null ? 0 : Math.max(0, Date.now() - pausedAtRef.current)
      pausedAtRef.current = next
      if (deltaMs === 0 || onPausedRef.current === undefined) return
      extraMsRef.current += deltaMs
      onPausedRef.current(deltaMs)
    }
    if (paused) {
      if (pausedAtRef.current === null) pausedAtRef.current = Date.now()
      const frozen = remainingMs(deadlineAt, offsetMs - extraMsRef.current, pausedAtRef.current)
      setClock((before) => ({ remainingMs: frozen, warningMs: before.warningMs }))
      if (onPausedRef.current === undefined) return
      const report = window.setInterval(() => reportPause(Date.now()), PAUSE_REPORT_MS)
      return () => window.clearInterval(report)
    }
    reportPause(null)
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

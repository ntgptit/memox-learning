import { useState } from 'react'

import { attemptRulesOf, type AttemptRules } from '../domain/attempt-settings'
import { clockUrgency, type ClockUrgency } from '../domain/exam-clock'
import type { AttemptInfo } from '../domain/exam-model'

import { useExamClock } from './use-exam-clock'
import { usePracticeClock } from './use-practice-clock'

export interface AttemptTimerInput {
  info: AttemptInfo | null
  offsetMs: number
  running: boolean
  paused: boolean
  deadlineAt: string | null
  onTimeUp: () => void
  saveActiveTime: (activeMs: number) => Promise<void> | void
  onPaused?: (deltaMs: number) => void
}

export type TimerDisplay = { kind: 'remaining'; ms: number; urgency: ClockUrgency } | { kind: 'overtime'; ms: number } | { kind: 'untimed' }

export interface AttemptTimer {
  rules: AttemptRules
  display: TimerDisplay | null
  timedOut: boolean
  timeUp: boolean
  warningMs: number | null
  saveActiveTimeNow: () => Promise<void> | void
}

const NO_SETTINGS: Pick<AttemptInfo, 'mode' | 'settings'> = { mode: 'mock', settings: null }

export interface TimerStatus {
  timedOut: boolean
  timeUp: boolean
  warningMs: number | null
}

export const TIMER_RUNNING: TimerStatus = { timedOut: false, timeUp: false, warningMs: null }

export function useAttemptTimer({ info, offsetMs, running, paused, deadlineAt, onTimeUp, saveActiveTime, onPaused }: AttemptTimerInput): AttemptTimer {
  const rules = attemptRulesOf(info ?? NO_SETTINGS)
  const limitMs = info?.timeLimitMs ?? null
  const counting = rules.clock === 'countdown' && limitMs !== null
  const [timeUp, setTimeUp] = useState(false)
  const deadline = useExamClock(rules.clock === 'deadline' ? deadlineAt : null, offsetMs, running && rules.clock === 'deadline', onTimeUp, paused, onPaused)
  const practice = usePracticeClock({
    limitMs: limitMs ?? 0,
    initialActiveMs: info?.activeMs ?? 0,
    running: running && counting,
    paused,
    save: saveActiveTime,
    onTimeUp: () => {
      setTimeUp(true)
      if (rules.autoSubmit) onTimeUp()
    },
    storageKey: info?.id ?? null,
  })
  const saveActiveTimeNow = () => (counting ? practice.saveNow() : undefined)

  if (rules.clock === 'deadline') {
    const remaining = deadline.remainingMs
    return {
      rules,
      display: remaining === null ? null : { kind: 'remaining', ms: remaining, urgency: clockUrgency(remaining) },
      timedOut: remaining !== null && remaining <= 0,
      timeUp: false,
      warningMs: deadline.warningMs,
      saveActiveTimeNow,
    }
  }
  if (!counting) return { rules, display: info?.mode === 'practice' ? { kind: 'untimed' } : null, timedOut: false, timeUp: false, warningMs: null, saveActiveTimeNow }
  const over = practice.remainingMs <= 0
  return {
    rules,
    display: over ? { kind: 'overtime', ms: practice.overtimeMs } : { kind: 'remaining', ms: practice.remainingMs, urgency: clockUrgency(practice.remainingMs) },
    timedOut: over && rules.autoSubmit,
    timeUp: timeUp && !rules.autoSubmit,
    warningMs: practice.warningMs,
    saveActiveTimeNow,
  }
}

import type { AttemptMode } from './exam-model'
import { jsonObjectOf } from './stored-json'

export interface PracticeSettings {
  timed: boolean
  autoSubmit: boolean
  checkEach: boolean
}

export interface AttemptSettings {
  practice: PracticeSettings | null
}

export interface AttemptRules {
  interaction: 'check' | 'save'
  clock: 'deadline' | 'countdown' | 'none'
  autoSubmit: boolean
}

const UNTIMED_CHECKED_PRACTICE: PracticeSettings = { timed: false, autoSubmit: false, checkEach: true }

export function attemptRulesOf(attempt: { mode: AttemptMode; settings?: AttemptSettings | null }): AttemptRules {
  if (attempt.mode === 'mock') return { interaction: 'save', clock: 'deadline', autoSubmit: true }
  const practice = attempt.settings?.practice ?? UNTIMED_CHECKED_PRACTICE
  return {
    interaction: practice.checkEach ? 'check' : 'save',
    clock: practice.timed ? 'countdown' : 'none',
    autoSubmit: practice.timed && practice.autoSubmit,
  }
}

export function practiceClock(limitMs: number, activeMs: number): { remainingMs: number; overtimeMs: number } {
  return { remainingMs: Math.max(0, limitMs - activeMs), overtimeMs: Math.max(0, activeMs - limitMs) }
}

export function parseAttemptSettings(raw: unknown): AttemptSettings | null {
  const value = jsonObjectOf(raw)
  if (value === null) return null
  const practice: PracticeSettings | null =
    typeof value.timed === 'boolean'
      ? { timed: value.timed, autoSubmit: value.auto_submit === true, checkEach: value.check_each !== false }
      : null
  return { practice }
}

export function serializeAttemptSettings(settings: AttemptSettings): string {
  const practice = settings.practice
  if (practice === null) return JSON.stringify({})
  return JSON.stringify({
    timed: practice.timed,
    auto_submit: practice.autoSubmit,
    check_each: practice.checkEach,
  })
}

export function practiceTiming(attempt: {
  mode: AttemptMode
  settings?: AttemptSettings | null
  activeMs?: number
  timeLimitMs?: number | null
}): { overtimeMs: number } | null {
  const limitMs = attempt.timeLimitMs ?? null
  if (attemptRulesOf(attempt).clock !== 'countdown' || limitMs === null) return null
  return { overtimeMs: practiceClock(limitMs, attempt.activeMs ?? 0).overtimeMs }
}

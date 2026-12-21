export const DEFAULT_PAUSE_MS = 2000
export const DEFAULT_PAUSE_BETWEEN_CARDS_MS = 500
export const PAUSE_STEP_MS = 500
export const MAX_PAUSE_MS = 10_000

export function isPauseMs(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_PAUSE_MS && value % PAUSE_STEP_MS === 0
}

export const RECALL_TIMER_MIN_SECONDS = 1
export const RECALL_TIMER_CHOICES: readonly number[] = [5, 10, 15, 20, 30, 60]
export const DEFAULT_RECALL_TIMER_SECONDS = 10

export function isRecallTimerSeconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= RECALL_TIMER_MIN_SECONDS
}

export function readRecallTimerSeconds(stored: unknown): unknown {
  return stored === 0 ? DEFAULT_RECALL_TIMER_SECONDS : stored
}

export const FILL_SEPARATOR_CHOICES = [',', ';'] as const
export type FillSeparator = (typeof FILL_SEPARATOR_CHOICES)[number]
export const DEFAULT_FILL_SEPARATORS: readonly string[] = [',', ';']

export function isFillSeparators(value: unknown): value is FillSeparator[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => (FILL_SEPARATOR_CHOICES as readonly unknown[]).includes(entry)) &&
    new Set(value).size === value.length
  )
}

export const FILL_CASE_MODES = ['auto', 'sensitive', 'insensitive'] as const
export type FillCaseMode = (typeof FILL_CASE_MODES)[number]

export function isFillCaseMode(value: unknown): value is FillCaseMode {
  return typeof value === 'string' && (FILL_CASE_MODES as readonly string[]).includes(value)
}

export function isCaseSensitiveByLanguage(value: unknown): value is Record<string, boolean> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((entry) => typeof entry === 'boolean')
}

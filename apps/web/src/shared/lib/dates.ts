import { format } from 'date-fns/format'

export const MS_PER_MINUTE = 60_000
export const MS_PER_HOUR = 3_600_000
export const MS_PER_DAY = 86_400_000

export function studyDayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function toTimestamp(date: Date): string {
  return date.toISOString()
}

export function elapsedMs(from: string | Date, now: Date): number {
  const start = typeof from === 'string' ? new Date(from) : from
  const startMs = start.getTime()
  if (Number.isNaN(startMs)) {
    throw new RangeError(`Invalid timestamp: ${String(from)}`)
  }
  return now.getTime() - startMs
}

export interface DurationParts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function durationParts(ms: number): DurationParts {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  }
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

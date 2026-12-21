export type RelativeUnit = 'minute' | 'hour' | 'day' | 'week' | 'month'

export interface RelativeTimeParts {
  value: number
  unit: RelativeUnit
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function relativeTimeParts(from: Date, now: Date): RelativeTimeParts {
  const elapsed = Math.max(0, now.getTime() - from.getTime())
  if (elapsed < HOUR) return { value: -Math.floor(elapsed / MINUTE), unit: 'minute' }
  if (elapsed < DAY) return { value: -Math.floor(elapsed / HOUR), unit: 'hour' }
  if (elapsed < 14 * DAY) return { value: -Math.floor(elapsed / DAY), unit: 'day' }
  if (elapsed < 60 * DAY) return { value: -Math.floor(elapsed / (7 * DAY)), unit: 'week' }
  return { value: -Math.floor(elapsed / (30 * DAY)), unit: 'month' }
}

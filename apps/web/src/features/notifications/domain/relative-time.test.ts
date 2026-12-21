import { describe, expect, it } from 'vitest'

import { relativeTimeParts } from './relative-time'

const NOW = new Date('2026-11-25T08:00:00Z')
const ago = (milliseconds: number) => new Date(NOW.getTime() - milliseconds)
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('relativeTimeParts', () => {
  it('counts minutes under an hour, with 0 meaning now', () => {
    expect(relativeTimeParts(ago(0), NOW)).toEqual({ value: -0, unit: 'minute' })
    expect(relativeTimeParts(ago(12 * MINUTE + 5_000), NOW)).toEqual({ value: -12, unit: 'minute' })
    expect(relativeTimeParts(ago(59 * MINUTE), NOW)).toEqual({ value: -59, unit: 'minute' })
  })

  it('moves up to hours, days, weeks and months at the boundaries', () => {
    expect(relativeTimeParts(ago(HOUR), NOW)).toEqual({ value: -1, unit: 'hour' })
    expect(relativeTimeParts(ago(23 * HOUR), NOW)).toEqual({ value: -23, unit: 'hour' })
    expect(relativeTimeParts(ago(DAY), NOW)).toEqual({ value: -1, unit: 'day' })
    expect(relativeTimeParts(ago(13 * DAY), NOW)).toEqual({ value: -13, unit: 'day' })
    expect(relativeTimeParts(ago(14 * DAY), NOW)).toEqual({ value: -2, unit: 'week' })
    expect(relativeTimeParts(ago(60 * DAY), NOW)).toEqual({ value: -2, unit: 'month' })
  })

  it('reads a moment in the future (a clock that runs ahead) as now', () => {
    expect(relativeTimeParts(new Date(NOW.getTime() + HOUR), NOW)).toEqual({ value: -0, unit: 'minute' })
  })
})

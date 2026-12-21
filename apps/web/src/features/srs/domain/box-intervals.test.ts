import { describe, expect, it } from 'vitest'

import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from '@/shared/lib/dates'

import { daysToMs, intervalRange, MAX_INTERVAL_MS, msToDays, validateIntervals } from './box-intervals'

const DEFAULTS = { 1: 1, 2: 2, 3: 3, 4: 7, 5: 14, 6: 30, 7: 90 } as const
const defaults = () => Object.fromEntries(Object.entries(DEFAULTS).map(([box, days]) => [box, days * MS_PER_DAY])) as Record<1 | 2 | 3 | 4 | 5 | 6 | 7, number>

describe('interval days', () => {
  it('converts whole days both ways', () => {
    expect(daysToMs(3)).toBe(3 * MS_PER_DAY)
    expect(msToDays(3 * MS_PER_DAY)).toBe(3)
  })

  it('shows an interval saved with hours or minutes as the next whole day, never below 1', () => {
    expect(msToDays(MS_PER_DAY + 2 * MS_PER_HOUR)).toBe(2)
    expect(msToDays(MS_PER_DAY + MS_PER_MINUTE)).toBe(2)
    expect(msToDays(12 * MS_PER_HOUR)).toBe(1)
    expect(msToDays(MS_PER_MINUTE)).toBe(1)
  })
})

describe('validateIntervals', () => {
  it('accepts the default schedule', () => {
    expect(validateIntervals(defaults())).toEqual({})
  })

  it('enforces 1 minute minimum, 240 days maximum and strictly increasing boxes', () => {
    expect(validateIntervals({ ...defaults(), 1: 30_000 })).toEqual({ 1: 'below_minimum' })
    expect(validateIntervals({ ...defaults(), 7: MAX_INTERVAL_MS + 1 })).toEqual({ 7: 'above_maximum' })
    expect(validateIntervals({ ...defaults(), 4: 3 * MS_PER_DAY })).toEqual({ 3: 'not_before_next', 4: 'not_after_previous' })
    expect(validateIntervals({ ...defaults(), 2: 1.5 })).toMatchObject({ 2: 'not_integer' })
  })

  it('compares in milliseconds, so close but increasing values are fine', () => {
    expect(validateIntervals({ ...defaults(), 2: MS_PER_DAY + MS_PER_MINUTE })).toEqual({})
  })
})

describe('intervalRange', () => {
  it('lies strictly between the neighbours and within the global bounds', () => {
    const intervals = defaults()
    expect(intervalRange(intervals, 1)).toEqual({ min: MS_PER_MINUTE, max: 2 * MS_PER_DAY - 1 })
    expect(intervalRange(intervals, 4)).toEqual({ min: 3 * MS_PER_DAY + 1, max: 14 * MS_PER_DAY - 1 })
    expect(intervalRange(intervals, 7)).toEqual({ min: 30 * MS_PER_DAY + 1, max: MAX_INTERVAL_MS })
  })
})

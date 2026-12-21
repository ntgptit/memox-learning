import { describe, expect, it } from 'vitest'

import { durationParts, elapsedMs, MS_PER_DAY, studyDayKey, toTimestamp } from './dates'

describe('studyDayKey', () => {
  it('uses the local calendar day, including just before and after midnight', () => {
    expect(studyDayKey(new Date(2026, 10, 4, 23, 59, 59))).toBe('2026-11-04')
    expect(studyDayKey(new Date(2026, 10, 5, 0, 0, 1))).toBe('2026-11-05')
  })
})

describe('elapsedMs', () => {
  const now = new Date('2026-11-04T10:00:00.000Z')

  it('measures from an ISO timestamp or a Date', () => {
    expect(elapsedMs('2026-11-03T10:00:00.000Z', now)).toBe(MS_PER_DAY)
    expect(elapsedMs(new Date('2026-11-04T09:59:00.000Z'), now)).toBe(60_000)
  })

  it('is negative when the start is in the future (clock set back)', () => {
    expect(elapsedMs('2026-11-04T10:00:01.000Z', now)).toBe(-1000)
  })

  it('rejects an unparsable timestamp', () => {
    expect(() => elapsedMs('yesterday', now)).toThrow(RangeError)
  })
})

describe('durationParts', () => {
  it('splits milliseconds into days, hours, minutes, seconds', () => {
    expect(durationParts(MS_PER_DAY + 2 * 3_600_000 + 3 * 60_000 + 4_999)).toEqual({ days: 1, hours: 2, minutes: 3, seconds: 4 })
  })

  it('clamps negative durations to zero', () => {
    expect(durationParts(-5_000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 })
  })
})

describe('toTimestamp', () => {
  it('stores UTC ISO strings', () => {
    expect(toTimestamp(new Date(Date.UTC(2026, 10, 4, 1, 2, 3)))).toBe('2026-11-04T01:02:03.000Z')
  })
})

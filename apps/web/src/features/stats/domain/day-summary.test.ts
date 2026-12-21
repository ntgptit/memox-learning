import { describe, expect, it } from 'vitest'

import { formatElapsedClock } from './day-summary'

describe('formatElapsedClock', () => {
  it('shows minutes and seconds below one hour, rounding down', () => {
    expect(formatElapsedClock(0)).toBe('00:00')
    expect(formatElapsedClock(59_999)).toBe('00:59')
    expect(formatElapsedClock(754_000)).toBe('12:34')
  })

  it('adds hours from one hour', () => {
    expect(formatElapsedClock(3_600_000)).toBe('1:00:00')
    expect(formatElapsedClock(3_725_000)).toBe('1:02:05')
  })

  it('never shows a negative time', () => {
    expect(formatElapsedClock(-5)).toBe('00:00')
  })
})

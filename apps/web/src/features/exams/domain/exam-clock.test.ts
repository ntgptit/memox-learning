import { describe, expect, it } from 'vitest'

import { audioDeadline, clockOffset, clockParts, clockUrgency, countdownParts, crossedWarning, formatClock, remainingMs } from './exam-clock'

describe('exam clock', () => {
  it('measures the countdown on the server clock, whatever the device clock says', () => {
    const serverNow = '2026-11-11T10:00:00.000Z'
    const deadline = '2026-11-11T10:10:00.000Z'
    const deviceNow = Date.parse(serverNow) - 3_600_000
    const offset = clockOffset(serverNow, deviceNow)
    expect(remainingMs(deadline, offset, deviceNow)).toBe(600_000)
    expect(remainingMs(deadline, offset, deviceNow + 590_000)).toBe(10_000)
    expect(remainingMs(deadline, offset, deviceNow + 700_000)).toBe(0)
  })

  it('falls back to no offset when the server time cannot be read', () => {
    expect(clockOffset('nonsense', 5)).toBe(0)
  })

  it('formats durations without milliseconds; a countdown rounds up', () => {
    expect(clockParts(3_725_900)).toEqual({ hours: 1, minutes: 2, seconds: 5 })
    expect(formatClock(65_000)).toBe('01:05')
    expect(formatClock(3_725_000)).toBe('1:02:05')
    expect(formatClock(900, 'up')).toBe('00:01')
    expect(formatClock(0, 'up')).toBe('00:00')
    expect(formatClock(-50)).toBe('00:00')
    expect(clockParts(90_000_000)).toEqual({ hours: 25, minutes: 0, seconds: 0 })
    expect(countdownParts(90_061_000)).toEqual({ days: 1, clock: '01:01:01' })
    expect(countdownParts(-1)).toEqual({ days: 0, clock: '00:00:00' })
  })

  it('announces five minutes and one minute left, once each, and not at zero', () => {
    expect(crossedWarning(301_000, 300_000)).toBe(300_000)
    expect(crossedWarning(300_000, 299_000)).toBeNull()
    expect(crossedWarning(61_000, 59_500)).toBe(60_000)
    expect(crossedWarning(500, 0)).toBeNull()
    expect(crossedWarning(900_000, 899_000)).toBeNull()
  })
})

describe('clockUrgency', () => {
  it('turns "soon" at the first warning and "last" at the last one', () => {
    expect(clockUrgency(5 * 60_000 + 1)).toBe('normal')
    expect(clockUrgency(5 * 60_000)).toBe('soon')
    expect(clockUrgency(60_001)).toBe('soon')
    expect(clockUrgency(60_000)).toBe('last')
    expect(clockUrgency(0)).toBe('last')
  })
})

describe('audioDeadline', () => {
  it('ends the attempt no earlier than the whole recording, rounded up to the millisecond', () => {
    expect(audioDeadline('2026-11-12T08:00:00.000Z', 2488.0004)).toBe('2026-11-12T08:41:28.001Z')
  })

  it('gives nothing for a start time or a length it cannot read', () => {
    expect(audioDeadline('not a time', 60)).toBeNull()
    expect(audioDeadline('2026-11-12T08:00:00.000Z', Number.NaN)).toBeNull()
    expect(audioDeadline('2026-11-12T08:00:00.000Z', Number.POSITIVE_INFINITY)).toBeNull()
  })
})

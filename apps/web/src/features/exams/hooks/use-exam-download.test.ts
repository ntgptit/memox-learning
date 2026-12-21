import { describe, expect, it } from 'vitest'

import { keptOnDevice } from './use-exam-download'

const NOW = Date.parse('2026-12-21T00:00:00Z')
const HOUR = 60 * 60 * 1000

describe('keptOnDevice', () => {
  it('is false for content fetched to work online, which expires within a day', () => {
    expect(keptOnDevice(NOW + 23 * HOUR, NOW)).toBe(false)
  })

  it('is true for content downloaded to keep, which lives far longer', () => {
    expect(keptOnDevice(NOW + 300 * 24 * HOUR, NOW)).toBe(true)
  })

  it('is true when the stream never expires or its status is not known yet', () => {
    expect(keptOnDevice(null, NOW)).toBe(true)
    expect(keptOnDevice(undefined, NOW)).toBe(true)
  })
})

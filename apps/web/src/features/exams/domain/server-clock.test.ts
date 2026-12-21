import { describe, expect, it } from 'vitest'

import { createServerClock } from './server-clock'

describe('createServerClock', () => {
  it('knows nothing until the server has been heard', () => {
    expect(createServerClock(() => 0).now()).toBeNull()
  })

  it('moves on from the anchor with the monotonic clock, whatever the device clock says', () => {
    let monotonic = 1_000
    const clock = createServerClock(() => monotonic)
    clock.anchor('2026-11-14T08:00:00.000Z')
    monotonic += 90_000
    expect(clock.now()?.toISOString()).toBe('2026-11-14T08:01:30.000Z')
  })

  it('ignores a time it cannot read', () => {
    const clock = createServerClock(() => 0)
    clock.anchor('not a time')
    expect(clock.now()).toBeNull()
  })
})

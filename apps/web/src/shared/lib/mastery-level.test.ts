import { describe, expect, it } from 'vitest'

import { MASTERY_LEVEL_STEPS, masteryLevel } from './mastery-level'

describe('masteryLevel', () => {
  it('has five steps', () => {
    expect(MASTERY_LEVEL_STEPS).toBe(5)
  })

  it.each([
    [0, 0, false],
    [1, 0, false],
    [19, 0, false],
    [20, 1, true],
    [39, 1, true],
    [40, 2, true],
    [42, 2, true],
    [99, 4, true],
    [100, 5, true],
  ])('%i %% fills %i steps (started: %s)', (percent, steps, isStarted) => {
    expect(masteryLevel(percent)).toEqual({ steps, isStarted })
  })

  it('clamps values outside 0 to 100 and treats a missing value as nothing learnt', () => {
    expect(masteryLevel(-5)).toEqual({ steps: 0, isStarted: false })
    expect(masteryLevel(140)).toEqual({ steps: 5, isStarted: true })
    expect(masteryLevel(Number.NaN)).toEqual({ steps: 0, isStarted: false })
  })
})

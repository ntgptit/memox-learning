import { describe, expect, it } from 'vitest'

import { clampPercent } from './percent'

describe('clampPercent', () => {
  it('keeps a share between 0 and 100 whatever comes in', () => {
    expect([clampPercent(-5), clampPercent(0), clampPercent(49.6), clampPercent(180), clampPercent(Number.NaN), clampPercent(Number.POSITIVE_INFINITY)]).toEqual([0, 0, 50, 100, 0, 0])
  })
})

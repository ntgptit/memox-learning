import { describe, expect, it } from 'vitest'

import { masteryCounts, MASTERY_LEVEL_ROWS } from './mastery-counts'

describe('masteryCounts', () => {
  it('lists the rows from five steps down to none', () => {
    expect(MASTERY_LEVEL_ROWS).toEqual([5, 4, 3, 2, 1, 0])
  })

  it('puts each card at the level its box progress draws (a step fills at each whole fifth: 20, 40, 60, 80, 100 %)', () => {
    const counts = masteryCounts([
      { percent: 0, cards: 15 },
      { percent: 12, cards: 5 },
      { percent: 25, cards: 9 },
      { percent: 37, cards: 4 },
      { percent: 50, cards: 6 },
      { percent: 62, cards: 2 },
      { percent: 75, cards: 3 },
      { percent: 87, cards: 7 },
      { percent: 100, cards: 18 },
    ])
    expect(counts.bySteps).toEqual({ 0: 20, 1: 13, 2: 6, 3: 5, 4: 7, 5: 18 })
    expect(counts.total).toBe(69)
  })

  it('counts nothing for no cards and keeps every row at zero', () => {
    expect(masteryCounts([])).toEqual({ total: 0, bySteps: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } })
  })
})

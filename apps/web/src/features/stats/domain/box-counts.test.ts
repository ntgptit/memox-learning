import { describe, expect, it } from 'vitest'

import { boxCounts, BOX_COUNT_ROWS } from './box-counts'

describe('boxCounts', () => {
  it('lists learned, the seven review boxes from 7 down to 1, then new', () => {
    expect(BOX_COUNT_ROWS).toEqual([100, 7, 6, 5, 4, 3, 2, 1, 0])
  })

  it('keeps every box apart, so a card in box 1 is not counted as new and box 7 is not learned', () => {
    const counts = boxCounts([
      { position: 0, cards: 15 },
      { position: 1, cards: 5 },
      { position: 3, cards: 4 },
      { position: 4, cards: 6 },
      { position: 7, cards: 7 },
      { position: 100, cards: 18 },
    ])
    expect(counts.byBox).toEqual({ 0: 15, 1: 5, 2: 0, 3: 4, 4: 6, 5: 0, 6: 0, 7: 7, 100: 18 })
    expect(counts.total).toBe(55)
  })

  it('counts nothing for no cards and keeps every row at zero', () => {
    expect(boxCounts([])).toEqual({ total: 0, byBox: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 100: 0 } })
  })
})

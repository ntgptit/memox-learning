import { describe, expect, it } from 'vitest'

import { SRS_BOX_COUNT, SRS_BOX_POSITIONS, srsBoxDistribution, srsBoxMaturity, srsBoxMaturityOf } from './box-maturity'

describe('srsBoxMaturity', () => {
  it('maps the nine positions 0, 1..7, 100 to the nine boxes in order', () => {
    expect(SRS_BOX_POSITIONS).toHaveLength(SRS_BOX_COUNT)
    expect(SRS_BOX_POSITIONS.map((position) => srsBoxMaturity(position).index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(SRS_BOX_POSITIONS.map((position) => srsBoxMaturity(position).tokenKey)).toEqual(['srs-box-0', 'srs-box-1', 'srs-box-2', 'srs-box-3', 'srs-box-4', 'srs-box-5', 'srs-box-6', 'srs-box-7', 'srs-box-8'])
  })

  it('names the tier: new, early boxes 1-4, late boxes 5-7 (as the late-learning rule), mastered', () => {
    expect(SRS_BOX_POSITIONS.map((position) => srsBoxMaturity(position).tier)).toEqual(['new', 'early', 'early', 'early', 'early', 'late', 'late', 'late', 'mastered'])
  })

  it('gives the progress through the ladder, 0 for new and 100 for mastered', () => {
    expect(SRS_BOX_POSITIONS.map((position) => srsBoxMaturity(position).progressPercent)).toEqual([0, 13, 25, 38, 50, 63, 75, 88, 100])
    expect(srsBoxMaturity(100)).toEqual({ position: 100, index: 8, tier: 'mastered', tokenKey: 'srs-box-8', progressPercent: 100 })
  })

  it('reads a raw number, refusing one that is not a box position', () => {
    expect(srsBoxMaturityOf(3)?.index).toBe(3)
    for (const value of [-1, 8, 50, 99, 101, 2.5, Number.NaN]) expect(srsBoxMaturityOf(value)).toBeNull()
  })
})

describe('srsBoxDistribution', () => {
  it('counts the cards in each of the nine boxes and skips unknown positions', () => {
    expect(srsBoxDistribution([0, 0, 1, 5, 7, 100, 100, 100, 42])).toEqual([2, 1, 0, 0, 0, 1, 0, 1, 3])
    expect(srsBoxDistribution([])).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0])
  })
})

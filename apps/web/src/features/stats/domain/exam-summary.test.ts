import { describe, expect, it } from 'vitest'

import { examSummary } from './exam-summary'

const RANGE = { from: '2026-11-26', to: '2026-12-09' }
const at = (month: number, day: number, hour = 10, minute = 0) => new Date(2026, month - 1, day, hour, minute).toISOString()
const result = (gradedAt: string, score: number, max = 300) => ({ gradedAt, score, max })

describe('examSummary', () => {
  it('has nothing to say before any graded result', () => {
    expect(examSummary([], RANGE)).toEqual({ count: 0, latest: null, change: null })
  })

  it('counts the results graded in the period and names the newest, with the change from the one before it (any time)', () => {
    const summary = examSummary(
      [result(at(12, 8, 10, 0), 168), result(at(10, 1, 10, 0), 120), result(at(12, 1, 10, 0), 155), result(at(11, 20, 10, 0), 140)],
      RANGE,
    )
    expect(summary).toEqual({ count: 2, latest: { score: 168, max: 300 }, change: 13 })
  })

  it('compares with the result before the period when it holds only one', () => {
    expect(examSummary([result(at(12, 2, 9, 0), 140), result(at(11, 20, 9, 0), 150)], RANGE)).toEqual({ count: 1, latest: { score: 140, max: 300 }, change: -10 })
  })

  it('does not compare scores out of different maxima', () => {
    expect(examSummary([result(at(12, 2, 9, 0), 80, 100), result(at(11, 20, 9, 0), 150, 300)], RANGE).change).toBeNull()
  })

  it('has no change for the first result ever', () => {
    expect(examSummary([result(at(12, 2, 9, 0), 140)], RANGE)).toEqual({ count: 1, latest: { score: 140, max: 300 }, change: null })
  })

  it('counts a result of the first and the last day of the period (local days)', () => {
    expect(examSummary([result(at(12, 9, 23, 30), 1), result(at(11, 26, 0, 10), 1)], RANGE).count).toBe(2)
  })

  it('has a count of zero, no newest and no change when none was graded in the period', () => {
    expect(examSummary([result(at(11, 1, 9, 0), 140)], RANGE)).toEqual({ count: 0, latest: null, change: null })
  })
})

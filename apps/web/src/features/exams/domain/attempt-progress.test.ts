import { describe, expect, it } from 'vitest'

import { attemptProgress } from './attempt-progress'

describe('attemptProgress', () => {
  it('counts the answered questions out of the attempt, with the bar value', () => {
    expect(attemptProgress(1, 50)).toEqual({ answered: 1, total: 50, percent: 2 })
    expect(attemptProgress(22, 70).percent).toBeCloseTo(31.43, 2)
  })

  it('never shows more answered than questions, nor less than none', () => {
    expect(attemptProgress(80, 70)).toEqual({ answered: 70, total: 70, percent: 100 })
    expect(attemptProgress(-3, 70)).toEqual({ answered: 0, total: 70, percent: 0 })
  })

  it('has no percent to divide when the attempt has no questions, and reads bad numbers as 0', () => {
    expect(attemptProgress(0, 0)).toEqual({ answered: 0, total: 0, percent: 0 })
    expect(attemptProgress(Number.NaN, Number.NaN)).toEqual({ answered: 0, total: 0, percent: 0 })
  })
})

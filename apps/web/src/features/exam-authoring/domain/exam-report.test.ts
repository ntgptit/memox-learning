import { describe, expect, it } from 'vitest'

import { questionRates } from './exam-report'

describe('the share of right answers per question', () => {
  it('runs in exam order (q10 after q9) over the attempts that answered each question', () => {
    const rows = questionRates({ q10: { answered: 4, correct: 1 }, q2: { answered: 2, correct: 1 }, q9: { answered: 4, correct: 4 } })
    expect(rows.map((row) => [row.number, row.rate])).toEqual([
      [2, 0.5],
      [9, 1],
      [10, 0.25],
    ])
  })

  it('numbers the refs from the paper’s first number (TOPIK I reading: 31)', () => {
    expect(questionRates({ q1: { answered: 1, correct: 1 }, q2: { answered: 1, correct: 0 } }, 31).map((row) => row.number)).toEqual([31, 32])
  })

  it('has no share when nobody answered', () => {
    expect(questionRates({ q1: { answered: 0, correct: 0 } })[0]?.rate).toBeNull()
  })
})

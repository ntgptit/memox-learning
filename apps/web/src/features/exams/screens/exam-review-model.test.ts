import { describe, expect, it } from 'vitest'

import { reviewPlace } from './exam-review-model'

const questions = [
  { number: 1, answered: true, correct: true },
  { number: 2, answered: true, correct: false },
  { number: 3, answered: false, correct: false },
  { number: 4, answered: true, correct: false },
]

describe('reviewPlace', () => {
  it('lists the questions of the filter and finds the asked one in it', () => {
    expect(reviewPlace(questions, 'wrong', new Set(), 4)).toEqual({ numbers: [2, 4], position: 1 })
  })

  it('falls back to the first of the filter when the asked question is not in it', () => {
    expect(reviewPlace(questions, 'wrong', new Set(), 1)).toEqual({ numbers: [2, 4], position: 0 })
    expect(reviewPlace(questions, 'all', new Set(), undefined)).toEqual({ numbers: [1, 2, 3, 4], position: 0 })
  })

  it('keeps the bookmarked questions, and says when a filter has none', () => {
    expect(reviewPlace(questions, 'bookmarked', new Set([3]), 3)).toEqual({ numbers: [3], position: 0 })
    expect(reviewPlace(questions, 'correct', new Set(), undefined).numbers).toEqual([1])
    expect(reviewPlace(questions, 'bookmarked', new Set(), undefined)).toEqual({ numbers: [], position: -1 })
  })
})

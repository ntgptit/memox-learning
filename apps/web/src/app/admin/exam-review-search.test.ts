import { describe, expect, it } from 'vitest'

import { validateExamReviewSearch, withReviewVersion } from './exam-review-search'

describe('validateExamReviewSearch (SCR-A-EXAM-REVIEW)', () => {
  it('keeps a version and a whole question number above 0', () => {
    expect(validateExamReviewSearch({ version: 'v-2', q: 3 })).toEqual({ version: 'v-2', q: 3 })
  })
  it('drops a question that is not a whole number above 0, an empty version and anything else', () => {
    expect(validateExamReviewSearch({ q: '3' })).toEqual({})
    expect(validateExamReviewSearch({ q: 0 })).toEqual({})
    expect(validateExamReviewSearch({ q: 2.5 })).toEqual({})
    expect(validateExamReviewSearch({ version: '', other: 1 })).toEqual({})
  })
})

describe('withReviewVersion (ACT-A-EXAM-REVIEW-VERSION)', () => {
  it('changes the version and keeps the question', () => {
    expect(withReviewVersion({ version: 'v-2', q: 3 }, 'v-1')).toEqual({ version: 'v-1', q: 3 })
    expect(withReviewVersion({ version: 'v-2', q: 3 }, null)).toEqual({ q: 3 })
    expect(withReviewVersion({}, 'v-1')).toEqual({ version: 'v-1' })
  })
})

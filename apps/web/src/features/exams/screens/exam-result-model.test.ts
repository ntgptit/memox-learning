import { describe, expect, it } from 'vitest'

import { recentOfScope } from './exam-result-model'

const trend = [
  { attemptId: 'a1', submittedAt: '2026-11-21', totalScore: 142, maxScore: 200, level: 1 },
  { attemptId: 'a2', submittedAt: '2026-11-30', totalScore: 155, maxScore: 200, level: 2 },
  { attemptId: 'a3', submittedAt: '2026-12-08', totalScore: 168, maxScore: 200, level: 2 },
  { attemptId: 'a4', submittedAt: '2026-12-09', totalScore: 120, maxScore: 200, level: 1 },
]

describe('recentOfScope', () => {
  it('takes the attempts up to this one, the last few, and the change since the one before', () => {
    expect(recentOfScope(trend, 'a3', 3)).toEqual({ points: trend.slice(0, 3), change: 13 })
  })

  it('has no change for the first attempt, and nothing when the attempt is not in the trend', () => {
    expect(recentOfScope(trend, 'a1', 3)).toEqual({ points: trend.slice(0, 1), change: null })
    expect(recentOfScope(trend, 'zz', 3)).toEqual({ points: [], change: null })
  })
})

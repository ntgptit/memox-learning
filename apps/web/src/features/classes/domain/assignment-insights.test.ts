import { describe, expect, it } from 'vitest'

import { assignmentInsightsOf, parseScoreText } from './assignment-insights'

describe('assignmentInsightsOf', () => {
  it('computes submission rate, average, extremes and four percentage score bands', () => {
    const result = assignmentInsightsOf(4, 5, [
      { total: 40, max: 40 },
      { total: 34, max: 40 },
      { total: 26, max: 40 },
      { total: 12, max: 40 },
    ])
    expect(result.submissionShare).toBe(0.8)
    expect(result.scoredCount).toBe(4)
    expect(result.averagePercent).toBe(70)
    expect(result.averageScore).toEqual({ total: 28, max: 40 })
    expect(result.highest).toEqual({ total: 40, max: 40 })
    expect(result.lowest).toEqual({ total: 12, max: 40 })
    expect(result.bands).toEqual([
      { id: 'high', count: 2, share: 0.5 },
      { id: 'good', count: 1, share: 0.25 },
      { id: 'fair', count: 0, share: 0 },
      { id: 'low', count: 1, share: 0.25 },
    ])
  })

  it('classifies exact 80%, 60%, and 40% decimal boundaries despite binary float rounding', () => {
    const exact = assignmentInsightsOf(6, 6, [
      { total: 9.04, max: 11.3 },
      { total: 80, max: 100 },
      { total: 6.78, max: 11.3 },
      { total: 60, max: 100 },
      { total: 4.52, max: 11.3 },
      { total: 40, max: 100 },
    ])
    expect(exact.bands).toEqual([
      { id: 'high', count: 2, share: 2 / 6 },
      { id: 'good', count: 2, share: 2 / 6 },
      { id: 'fair', count: 2, share: 2 / 6 },
      { id: 'low', count: 0, share: 0 },
    ])

    const justBelow = assignmentInsightsOf(3, 3, [
      { total: 79.5, max: 100 },
      { total: 59.5, max: 100 },
      { total: 39.5, max: 100 },
    ])
    expect(justBelow.bands).toEqual([
      { id: 'high', count: 0, share: 0 },
      { id: 'good', count: 1, share: 1 / 3 },
      { id: 'fair', count: 1, share: 1 / 3 },
      { id: 'low', count: 1, share: 1 / 3 },
    ])
  })

  it('handles empty scores and mixed max scores safely', () => {
    const empty = assignmentInsightsOf(0, 0, [])
    expect(empty.submissionShare).toBe(0)
    expect(empty.scoredCount).toBe(0)
    expect(empty.averageScore).toBeNull()
    expect(empty.bands.every((band) => band.count === 0 && band.share === 0)).toBe(true)

    const mixed = assignmentInsightsOf(2, 2, [
      { total: 20, max: 40 },
      { total: 50, max: 100 },
    ])
    expect(mixed.averageScore).toBeNull()
    expect(mixed.averagePercent).toBe(50)
    expect(mixed.bands.find((band) => band.id === 'fair')).toEqual({ id: 'fair', count: 2, share: 1 })
  })

  it('parses formatted score strings and rejects invalid input', () => {
    expect(parseScoreText('36 / 40')).toEqual({ total: 36, max: 40 })
    expect(parseScoreText('29/30')).toEqual({ total: 29, max: 30 })
    expect(parseScoreText('10 / 0')).toBeNull()
    expect(parseScoreText(null)).toBeNull()
  })
})

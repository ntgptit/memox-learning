import { describe, expect, it } from 'vitest'

import { buildDailySeries, EMPTY_DAY } from './daily-series'
import {
  axisMax,
  bucketUnit,
  periodBuckets,
  periodChange,
  periodRange,
  reviewAnswerCount,
  reviewQuality,
  studyMinutes,
  studyMs,
  studyTimeParts,
  sumTotals,
} from './stats-period'

const TODAY = new Date(2026, 11, 9, 9, 0)

describe('periodRange', () => {
  it('takes the last 1, 2, 4 or 12 weeks ending today and the same number of days before them', () => {
    expect(periodRange(1, TODAY)).toEqual({ from: '2026-12-03', to: '2026-12-09', previousFrom: '2026-11-26', previousTo: '2026-12-02' })
    expect(periodRange(2, TODAY)).toEqual({ from: '2026-11-26', to: '2026-12-09', previousFrom: '2026-11-12', previousTo: '2026-11-25' })
    expect(periodRange(4, TODAY)).toEqual({ from: '2026-11-12', to: '2026-12-09', previousFrom: '2026-10-15', previousTo: '2026-11-11' })
    expect(periodRange(12, TODAY)).toEqual({ from: '2026-09-17', to: '2026-12-09', previousFrom: '2026-06-25', previousTo: '2026-09-16' })
  })
})

describe('bucketUnit', () => {
  it('draws a column per day for one or two weeks and per week for four or twelve (BUSINESS_RULES §5, S37)', () => {
    expect([1, 2, 4, 12].map((weeks) => bucketUnit(weeks as 1 | 2 | 4 | 12))).toEqual(['day', 'day', 'week', 'week'])
  })
})

describe('periodBuckets', () => {
  const totals = new Map([
    ['2026-11-12', { rightRepeatCount: 3, repeatingMs: 60_000 }],
    ['2026-11-18', { rightRepeatCount: 2, learnedCards: 1 }],
    ['2026-11-19', { learningMs: 120_000 }],
    ['2026-12-09', { wrongRepeatCount: 4, learnedCards: 2 }],
  ])
  const range = periodRange(4, TODAY)
  const series = buildDailySeries(range.from, range.to, totals)

  it('keeps one column per day for one or two weeks', () => {
    const buckets = periodBuckets(2, series.slice(-14))
    expect(buckets).toHaveLength(14)
    expect(buckets.at(-1)).toMatchObject({ key: '2026-12-09', start: '2026-12-09', end: '2026-12-09' })
  })

  it('sums seven days per column for four or twelve weeks, the last column ending today', () => {
    const buckets = periodBuckets(4, series)
    expect(buckets.map((bucket) => [bucket.key, bucket.start, bucket.end])).toEqual([
      ['2026-11-12', '2026-11-12', '2026-11-18'],
      ['2026-11-19', '2026-11-19', '2026-11-25'],
      ['2026-11-26', '2026-11-26', '2026-12-02'],
      ['2026-12-03', '2026-12-03', '2026-12-09'],
    ])
    expect(buckets.map((bucket) => studyMinutes(bucket.totals))).toEqual([1, 2, 0, 0])
    expect(buckets.map((bucket) => bucket.totals.learnedCards)).toEqual([1, 0, 0, 2])
  })
})

describe('figures of the period', () => {
  const day = { ...EMPTY_DAY, rightCount: 3, wrongCount: 1, rightRepeatCount: 4, wrongRepeatCount: 2, learningMs: 90_000, repeatingMs: 59_000, totalMs: 999_000, learnedCards: 5 }

  it('adds the learning and the review time (not the app time) and rounds it to minutes', () => {
    expect(studyMs(day)).toBe(149_000)
    expect(studyMinutes(day)).toBe(2)
  })

  it('counts the answers given in review, right and wrong, and the share that was right', () => {
    expect(reviewAnswerCount(day)).toBe(6)
    expect(reviewQuality(day)).toBeCloseTo(4 / 6)
  })

  it('has no share without a review answer (a dash, not 100%)', () => {
    expect(reviewQuality({ ...EMPTY_DAY, rightCount: 5 })).toBeNull()
    expect(reviewAnswerCount(EMPTY_DAY)).toBe(0)
  })

  it('sums days field by field', () => {
    expect(sumTotals([day, day])).toMatchObject({ rightCount: 6, learningMs: 180_000, learnedCards: 10 })
  })
})

describe('studyTimeParts', () => {
  it('splits whole minutes into hours and minutes; under an hour has no hours', () => {
    expect(studyTimeParts(3 * 3_600_000 + 12 * 60_000)).toEqual({ hours: 3, minutes: 12 })
    expect(studyTimeParts(45 * 60_000)).toEqual({ hours: 0, minutes: 45 })
    expect(studyTimeParts(0)).toEqual({ hours: 0, minutes: 0 })
  })

  it('rounds to the nearest minute, carrying into the hour', () => {
    expect(studyTimeParts(59 * 60_000 + 40_000)).toEqual({ hours: 1, minutes: 0 })
    expect(studyTimeParts(29_000)).toEqual({ hours: 0, minutes: 0 })
  })
})

describe('periodChange', () => {
  it('is a fraction of the previous period, and absent when there was nothing before', () => {
    expect(periodChange(112, 100)).toBeCloseTo(0.12)
    expect(periodChange(95, 100)).toBeCloseTo(-0.05)
    expect(periodChange(5, 0)).toBeNull()
  })
})

describe('axisMax', () => {
  it('rounds up to an even step so the middle line is a whole number', () => {
    expect([0, 1, 3, 5, 31, 40, 41, 96, 102, 1019].map(axisMax)).toEqual([2, 2, 4, 6, 40, 40, 50, 100, 120, 1200])
  })
})

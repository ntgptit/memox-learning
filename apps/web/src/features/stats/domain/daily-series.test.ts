import { describe, expect, it } from 'vitest'

import { buildDailySeries, dayRange, studyStreak } from './daily-series'

describe('dayRange', () => {
  it('lists every day inclusive, across month ends', () => {
    expect(dayRange('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'])
    expect(dayRange('2026-11-02', '2026-11-01')).toEqual([])
  })
})

describe('buildDailySeries', () => {
  it('fills missing days with zeros and computes quality', () => {
    const series = buildDailySeries('2026-11-01', '2026-11-03', new Map([['2026-11-02', { rightCount: 3, wrongRepeatCount: 1, totalMs: 60_000 }]]))
    expect(series.map((point) => point.day)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03'])
    expect(series[0]).toMatchObject({ rightCount: 0, quality: 1 })
    expect(series[1]).toMatchObject({ rightCount: 3, wrongRepeatCount: 1, totalMs: 60_000, quality: 0.75 })
  })
})

describe('studyStreak', () => {
  const series = (answers: number[]) =>
    buildDailySeries('2026-11-01', `2026-11-0${answers.length}`, new Map(answers.map((count, index) => [`2026-11-0${index + 1}`, { rightCount: count }])))

  it('counts consecutive answered days up to today', () => {
    expect(studyStreak(series([1, 0, 2, 3]))).toBe(2)
  })

  it('does not break because today has no answer yet', () => {
    expect(studyStreak(series([1, 1, 1, 0]))).toBe(3)
    expect(studyStreak(series([1, 0, 0]))).toBe(0)
    expect(studyStreak([])).toBe(0)
  })
})

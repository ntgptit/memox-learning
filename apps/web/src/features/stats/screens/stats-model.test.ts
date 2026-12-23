import { describe, expect, it } from 'vitest'

import type { StatsData } from '../data/stats-reader'
import { buildDailySeries, type DayTotals } from '../domain/daily-series'

import { pairValue, statsModel } from './stats-model'

const MINUTE = 60_000

function series(from: string, to: string, days: Record<string, Partial<DayTotals>> = {}) {
  return buildDailySeries(from, to, new Map(Object.entries(days)))
}

function data(overrides: Partial<StatsData> = {}): StatsData {
  return {
    series: series('2026-11-26', '2026-12-09'),
    previous: series('2026-11-12', '2026-11-25'),
    pairs: [],
    boxes: { total: 0, byBox: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 100: 0 } },
    streak: { current: 0, longest: 0, daysInMonth: 0 },
    exams: { count: 0, latest: null, change: null },
    ...overrides,
  }
}

describe('statsModel (S37, BUSINESS_RULES §5 "Màn Tiến độ theo concept")', () => {
  it('sums the four figures over the period and compares the study time with the period before', () => {
    const model = statsModel(
      data({
        series: series('2026-11-26', '2026-12-09', {
          '2026-12-08': { learningMs: 30 * MINUTE, repeatingMs: 30 * MINUTE, rightRepeatCount: 6, wrongRepeatCount: 2, learnedCards: 3 },
          '2026-12-09': { repeatingMs: 6 * MINUTE, rightRepeatCount: 2, learnedCards: 1, totalMs: 99 * MINUTE },
        }),
        previous: series('2026-11-12', '2026-11-25', { '2026-11-20': { learningMs: 55 * MINUTE } }),
      }),
      2,
    )
    expect(model.figures).toEqual({ studyMs: 66 * MINUTE, change: 0.2, reviews: 10, learned: 4, recall: 0.8 })
  })

  it('has no change when the period before had no study, and no recall share before any review (ST-C-STATS-EMPTY: "—", not 100 %)', () => {
    const model = statsModel(data(), 2)
    expect(model.figures).toEqual({ studyMs: 0, change: null, reviews: 0, learned: 0, recall: null })
  })

  it('draws a column per day for one or two weeks, the last one today', () => {
    const model = statsModel(data({ series: series('2026-11-26', '2026-12-09', { '2026-12-09': { learningMs: 29 * MINUTE } }) }), 2)
    expect(model.chart.unit).toBe('day')
    expect(model.chart.from).toBe('2026-11-26')
    expect(model.chart.columns).toHaveLength(14)
    expect(model.chart.columns.at(-1)).toEqual({ start: '2026-12-09', end: '2026-12-09', minutes: 29, last: true })
    expect(model.chart.columns.filter((column) => column.last)).toHaveLength(1)
    expect(model.chart.empty).toBe(false)
    expect(model.chart.top).toBeGreaterThanOrEqual(29)
  })

  it('draws a column per seven days for four or twelve weeks', () => {
    const model = statsModel(data({ series: series('2026-11-12', '2026-12-09', { '2026-12-03': { learningMs: 10 * MINUTE }, '2026-12-09': { repeatingMs: 5 * MINUTE } }) }), 4)
    expect(model.chart.unit).toBe('week')
    expect(model.chart.columns.map((column) => [column.start, column.end, column.minutes])).toEqual([
      ['2026-11-12', '2026-11-18', 0],
      ['2026-11-19', '2026-11-25', 0],
      ['2026-11-26', '2026-12-02', 0],
      ['2026-12-03', '2026-12-09', 15],
    ])
  })

  it('still draws every column at 0 minutes when nothing was studied (defect 2026-12-02-chart-all-zero-shown-as-empty)', () => {
    const model = statsModel(data(), 1 as const)
    expect(model.chart.empty).toBe(true)
    expect(model.chart.columns.every((column) => column.minutes === 0)).toBe(true)
    expect(model.chart.top).toBeGreaterThan(0)
  })

  it('hides the box block without cards (ST-C-STATS-NO-CARDS) and the exam row without a graded exam (ST-C-STATS-EXAMS)', () => {
    const empty = statsModel(data(), 2)
    expect(empty.boxes).toBeNull()
    expect(empty.exams).toBeNull()
    const full = statsModel(
      data({ boxes: { total: 3, byBox: { 0: 1, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 100: 2 } }, exams: { count: 2, latest: { score: 168, max: 200 }, change: 13 } }),
      2,
    )
    expect(full.boxes?.total).toBe(3)
    expect(full.exams).toEqual({ count: 2, latest: { score: 168, max: 200 }, change: 13 })
  })

  it('offers the pair filter from two pairs only (ST-C-STATS-PAIR-FILTER)', () => {
    const one = statsModel(data({ pairs: [{ lower: 1, higher: 2, label: 'English – Vietnamese' }] }), 2)
    expect(one.pairs).toEqual([])
    const two = statsModel(
      data({
        pairs: [
          { lower: 1, higher: 2, label: 'English – Vietnamese' },
          { lower: 2, higher: 3, label: 'Vietnamese – Japanese' },
        ],
      }),
      2,
    )
    expect(two.pairs).toEqual([
      { value: '1-2', label: 'English – Vietnamese' },
      { value: '2-3', label: 'Vietnamese – Japanese' },
    ])
  })
})

describe('pairValue', () => {
  it('reads a pair back from the filter value, null for every pair or a value that is not one', () => {
    expect(pairValue('1-2')).toEqual({ lower: 1, higher: 2 })
    expect(pairValue('all')).toBeNull()
    expect(pairValue('x-2')).toBeNull()
  })
})

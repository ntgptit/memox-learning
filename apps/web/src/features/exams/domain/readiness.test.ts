import { describe, expect, it } from 'vitest'

import { activeExamTarget, computeExamReadiness, examDayOf, leveragesOf, targetScoreOf, type ExamTarget } from './readiness'

const NOW = '2026-12-16T09:00:00.000Z'
const TODAY = '2026-12-16'
const bands = [
  { level: 0, minTotal: 0 },
  { level: 1, minTotal: 80 },
  { level: 2, minTotal: 140 },
]
const target: ExamTarget = { id: 't1', formatId: 'f1', targetLevel: 2, targetScore: null, examDate: '2027-01-15', dailyMinutes: 20, updatedAt: NOW }
const attempts = [
  { totalScore: 100, maxScore: 200, submittedAt: '2026-12-10T00:00:00.000Z' },
  { totalScore: 110, maxScore: 200, submittedAt: '2026-12-12T00:00:00.000Z' },
  { totalScore: 120, maxScore: 200, submittedAt: '2026-12-14T00:00:00.000Z' },
  { totalScore: 10, maxScore: 200, submittedAt: '2026-01-01T00:00:00.000Z' },
]
const weak = [
  { ref: 'g1', skill: 'reading' as const, instruction: 'Main idea', focus: '[1~2] Main idea', right: 1, total: 4, lostPoints: 9, attempts: 2 },
  { ref: 'g2', skill: 'listening' as const, instruction: 'Pictures', focus: 'Pictures', right: 0, total: 2, lostPoints: 4, attempts: 2 },
  { ref: 'g3', skill: 'reading' as const, instruction: 'Order', focus: 'Order', right: 2, total: 4, lostPoints: 10, attempts: 3 },
  { ref: 'g4', skill: 'reading' as const, instruction: 'Done', focus: 'Done', right: 3, total: 3, lostPoints: 0, attempts: 1 },
]

describe('exam readiness', () => {
  it('takes the target score from the target, else from the level band', () => {
    expect(targetScoreOf(target, bands)).toBe(140)
    expect(targetScoreOf({ ...target, targetScore: 150 }, bands)).toBe(150)
    expect(targetScoreOf({ ...target, targetLevel: 5 }, bands)).toBeNull()
  })

  it('does not borrow the threshold of another level when the target level has no band', () => {
    const gapped = [
      { level: 3, minTotal: 120 },
      { level: 5, minTotal: 190 },
    ]
    expect(targetScoreOf({ ...target, targetLevel: 4 }, gapped)).toBeNull()
    expect(targetScoreOf({ ...target, targetLevel: 1 }, gapped)).toBeNull()
  })

  it('tells an upcoming exam day from today and from a day that has passed, by calendar date', () => {
    expect(examDayOf('2026-12-18', '2026-12-18')).toEqual({ kind: 'today' })
    expect(examDayOf('2026-12-17', '2026-12-18')).toEqual({ kind: 'past' })
    expect(examDayOf('2026-11-01', '2026-12-18')).toEqual({ kind: 'past' })
    expect(examDayOf('2026-12-25', '2026-12-18')).toEqual({ kind: 'upcoming', days: 7 })
    expect(examDayOf('2027-01-01', '2026-12-31')).toEqual({ kind: 'upcoming', days: 1 })
    expect(examDayOf('x', '2026-12-18')).toBeNull()
    expect(examDayOf(null, '2026-12-18')).toBeNull()
  })

  it('has no exam day for a date that is not on the calendar', () => {
    expect(examDayOf('2026-02-30', '2026-03-02')).toBeNull()
    expect(examDayOf('2026-13-01', '2026-12-18')).toBeNull()
    expect(examDayOf('2026-02-29', '2026-02-28')).toBeNull()
    expect(examDayOf('2028-02-29', '2028-02-28')).toEqual({ kind: 'upcoming', days: 1 })
    expect(examDayOf('2026-12-18', '2026-12-32')).toBeNull()
  })

  it('follows the target saved last among the formats still on the device', () => {
    const older = { ...target, id: 'a', formatId: 'f1', updatedAt: '2026-12-01T00:00:00.000Z' }
    const newer = { ...target, id: 'b', formatId: 'f2', updatedAt: '2026-12-10T00:00:00.000Z' }
    const gone = { ...target, id: 'c', formatId: 'f9', updatedAt: '2026-12-15T00:00:00.000Z' }
    expect(activeExamTarget([older, newer, gone], ['f1', 'f2'])?.id).toBe('b')
    expect(activeExamTarget([older, gone], ['f1', 'f2'])?.id).toBe('a')
    expect(activeExamTarget([gone], ['f1'])).toBeNull()
    expect(activeExamTarget([], ['f1'])).toBeNull()
  })

  it('ranks the two types by the average points lost per attempt, unrounded', () => {
    expect(leveragesOf(weak).map((item) => [item.ref, item.averageLostPoints, item.accuracyPercent])).toEqual([
      ['g1', 4.5, 25],
      ['g3', 10 / 3, 50],
    ])
  })

  it('computes gap, readiness and a recommended daily time from the three latest whole attempts', () => {
    const readiness = computeExamReadiness(target, attempts, bands, weak, TODAY)
    expect(readiness).toMatchObject({ examDay: { kind: 'upcoming', days: 30 }, currentScore: 110, targetScore: 140, maxScore: 200, scoreGap: 30, readinessPercent: 79 })
    expect(readiness.recommendedDailyMinutes).toBe(35)
    expect(readiness.topLeverages).toHaveLength(2)
  })

  it('is ready at 100 percent once the target is reached, and has no score without attempts', () => {
    expect(computeExamReadiness({ ...target, targetScore: 90 }, attempts, bands, [], TODAY)).toMatchObject({ scoreGap: 0, readinessPercent: 100, recommendedDailyMinutes: 20 })
    expect(computeExamReadiness(target, [], bands, [], TODAY)).toMatchObject({ currentScore: null, scoreGap: null, readinessPercent: 0, recommendedDailyMinutes: 20 })
  })

  it('asks for more time when the exam is close', () => {
    expect(computeExamReadiness({ ...target, examDate: '2026-12-20' }, attempts, bands, [], TODAY).recommendedDailyMinutes).toBe(46)
    expect(computeExamReadiness({ ...target, examDate: TODAY }, attempts, bands, [], TODAY).recommendedDailyMinutes).toBe(46)
  })

  it('stops counting down once the exam day has passed', () => {
    const readiness = computeExamReadiness({ ...target, examDate: '2026-12-01' }, attempts, bands, [], TODAY)
    expect(readiness.examDay).toEqual({ kind: 'past' })
    expect(readiness.recommendedDailyMinutes).toBe(23)
  })
})

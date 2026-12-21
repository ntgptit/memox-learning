import { describe, expect, it } from 'vitest'

import type { AttemptRow } from '../data/exam-catalogue'

import { historyFigures, historyOfScope, scalesOf } from './exam-history-model'

let next = 0
function row(overrides: Partial<AttemptRow> = {}): AttemptRow {
  next += 1
  return {
    attemptId: `a${next}`,
    examId: 'e1',
    examTitle: 'TOPIK I kỳ 102',
    versionId: 'v1',
    version: 1,
    isCurrentVersion: true,
    mode: 'mock',
    skill: null,
    status: 'submitted',
    startedAt: '2026-12-01T09:00:00Z',
    deadlineAt: null,
    submittedAt: '2026-12-01T10:00:00Z',
    totalScore: 150,
    maxScore: 200,
    correctCount: 50,
    answeredCount: 60,
    questionCount: 70,
    level: 2,
    durationMs: 3_600_000,
    ...overrides,
  }
}

describe('historyOfScope', () => {
  it('keeps the closed attempts of the scope, newest first, and the running ones apart', () => {
    const running = row({ status: 'in_progress', submittedAt: null })
    const reading = row({ skill: 'reading' })
    const whole = row()
    const split = historyOfScope([running, reading, whole], 'full')
    expect(split.closed.map((item) => item.attemptId)).toEqual([whole.attemptId])
    expect(split.running.map((item) => item.attemptId)).toEqual([running.attemptId])
    expect(historyOfScope([running, reading, whole], 'reading').closed).toEqual([reading])
  })
})

describe('historyFigures', () => {
  it('takes the best and the average of the mock scores, and the change from the one before the latest', () => {
    const figures = historyFigures([row({ totalScore: 168 }), row({ totalScore: 155 }), row({ totalScore: 142 }), row({ mode: 'practice', totalScore: 30 })])
    expect(figures).toEqual({ best: 168, average: 155, maxScore: 200, change: 13, otherScale: new Set() })
  })

  it('has no change with one mock, and nothing without one', () => {
    expect(historyFigures([row({ totalScore: 100 })])).toEqual({ best: 100, average: 100, maxScore: 200, change: null, otherScale: new Set() })
    expect(historyFigures([row({ mode: 'practice' })])).toBeNull()
  })
})

describe('historyFigures across scales (TPK-HIS-03)', () => {
  const point = (attemptId: string, blueprintVersion: number, scaleVersion: number) => ({ attemptId, examTitle: 'x', submittedAt: '', totalScore: 0, maxScore: 0, level: null, blueprintVersion, scaleVersion })

  it('compares only the attempts graded on the latest one\'s structure and scale, and names the others', () => {
    const latest = row({ totalScore: 160 })
    const sameScale = row({ totalScore: 150 })
    const oldScale = row({ totalScore: 190 })
    const scales = scalesOf([point(oldScale.attemptId, 1, 1), point(sameScale.attemptId, 1, 2), point(latest.attemptId, 1, 2)])
    const figures = historyFigures([latest, oldScale, sameScale], scales)
    expect(figures).toEqual({ best: 160, average: 155, maxScore: 200, change: 10, otherScale: new Set([oldScale.attemptId]) })
  })

  it('counts another exam structure as another scale too', () => {
    const latest = row({ totalScore: 160 })
    const oldBlueprint = row({ totalScore: 120 })
    const figures = historyFigures([latest, oldBlueprint], scalesOf([point(oldBlueprint.attemptId, 1, 2), point(latest.attemptId, 2, 2)]))
    expect(figures?.otherScale).toEqual(new Set([oldBlueprint.attemptId]))
    expect(figures?.change).toBeNull()
  })

  it('keeps an attempt whose scale is not known (a part score, or past the 50 read) with the others', () => {
    const latest = row({ totalScore: 160 })
    const unknown = row({ totalScore: 140 })
    const figures = historyFigures([latest, unknown], scalesOf([point(latest.attemptId, 1, 2)]))
    expect(figures).toEqual({ best: 160, average: 150, maxScore: 200, change: 20, otherScale: new Set() })
  })
})

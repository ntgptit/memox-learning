import { describe, expect, it } from 'vitest'

import type { AttemptRow, PublishedExam } from '../data/exam-catalogue'

import { buildHubGroups, openAttemptItem, readinessFormatOf, scaleLevelsOf } from './exam-hub-model'

function exam(examId: string, kind: 'test' | 'practice'): PublishedExam {
  return {
    examId,
    versionId: `v-${examId}`,
    code: examId,
    title: `Exam ${examId}`,
    kind,
    sections: [],
    features: { explanations: false, transcripts: false, vocabularyDeckId: null },
    questionCount: 10,
    myAttempts: 0,
    myBest: null,
    myOpenAttempts: 0,
  }
}

function attempt(overrides: Partial<AttemptRow> = {}): AttemptRow {
  return {
    attemptId: 'a1',
    examId: 'e1',
    examTitle: 'TOPIK I kỳ 102',
    versionId: 'v1',
    version: 1,
    isCurrentVersion: true,
    mode: 'mock',
    skill: null,
    status: 'in_progress',
    startedAt: '2026-12-10T09:00:00Z',
    deadlineAt: '2026-12-10T10:00:00Z',
    submittedAt: null,
    totalScore: null,
    maxScore: null,
    correctCount: null,
    answeredCount: 23,
    questionCount: 70,
    level: null,
    durationMs: null,
    ...overrides,
  }
}

describe('buildHubGroups', () => {
  it('splits the exams by kind, keeps the first few of each in format order', () => {
    const groups = buildHubGroups(
      [
        { formatId: 'f1', exams: [exam('a', 'test'), exam('b', 'practice'), exam('c', 'test')] },
        { formatId: 'f2', exams: [exam('d', 'test'), exam('e', 'test')] },
      ],
      3,
    )
    expect(groups.tests.items.map((item) => item.examId)).toEqual(['a', 'c', 'd'])
    expect(groups.tests.hidden).toBe(1)
    expect(groups.practices.items.map((item) => item.examId)).toEqual(['b'])
    expect(groups.practices.hidden).toBe(0)
  })

  it('points "see more" at the format only when every exam of the kind is in one format', () => {
    const groups = buildHubGroups(
      [
        { formatId: 'f1', exams: [exam('a', 'test'), exam('b', 'practice')] },
        { formatId: 'f2', exams: [exam('d', 'test')] },
      ],
      3,
    )
    expect(groups.tests.moreFormatId).toBeNull()
    expect(groups.practices.moreFormatId).toBe('f1')
  })

  it('has no "see more" for an empty kind', () => {
    expect(buildHubGroups([{ formatId: 'f1', exams: [exam('a', 'test')] }], 3).practices.moreFormatId).toBeNull()
  })
})

describe('openAttemptItem', () => {
  it('counts whole minutes left on the deadline, rounding up', () => {
    const item = openAttemptItem(attempt(), Date.parse('2026-12-10T09:21:30Z'))
    expect(item).toMatchObject({ attemptId: 'a1', title: 'TOPIK I kỳ 102', answered: 23, total: 70, minutesLeft: 39 })
  })

  it('counts the minutes left of a timed practice from the time it still has', () => {
    expect(openAttemptItem(attempt({ deadlineAt: null, mode: 'practice', practiceTimeLeftMs: 61_000 }), 0).minutesLeft).toBe(2)
    expect(openAttemptItem(attempt({ deadlineAt: null, mode: 'practice', practiceTimeLeftMs: -5_000 }), 0).minutesLeft).toBe(0)
  })

  it('has no minutes left without a deadline, and never below zero', () => {
    expect(openAttemptItem(attempt({ deadlineAt: null, mode: 'practice' }), 0).minutesLeft).toBeNull()
    expect(openAttemptItem(attempt(), Date.parse('2026-12-10T11:00:00Z')).minutesLeft).toBe(0)
  })
})

describe('readinessFormatOf', () => {
  const formats = [{ id: 'f1' }, { id: 'f2' }]

  it('has no readiness format while the targets are still loading or failed', () => {
    expect(readinessFormatOf(formats, null, 'loading')).toBeNull()
    expect(readinessFormatOf(formats, { formatId: 'f2' }, 'error')).toBeNull()
  })

  it('takes the format of the target, else the first format, once the targets are read', () => {
    expect(readinessFormatOf(formats, { formatId: 'f2' }, 'ready')?.id).toBe('f2')
    expect(readinessFormatOf(formats, null, 'ready')?.id).toBe('f1')
    expect(readinessFormatOf([], null, 'ready')).toBeNull()
  })
})

describe('scaleLevelsOf', () => {
  it('lists the levels of the scale behind each exam readiness and nothing for an exam without one', () => {
    const levels = scaleLevelsOf({
      f1: { attempts: [], levelBands: [], weakGroups: [] },
      f2: {
        attempts: [],
        levelBands: [
          { level: 3, minTotal: 120 },
          { level: 5, minTotal: 190 },
        ],
        weakGroups: [],
      },
    })
    expect(levels).toEqual({ f2: [3, 5] })
  })
})

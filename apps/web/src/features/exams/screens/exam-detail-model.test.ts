import { describe, expect, it } from 'vitest'

import type { ExamOverview } from '../data/exam-overview'

import { overviewFigures, startChoices } from './exam-detail-model'

function overview(overrides: Partial<ExamOverview> = {}): ExamOverview {
  return {
    examId: 'e1',
    title: 'TOPIK II kỳ 96',
    code: '96',
    kind: 'test',
    formatId: 'f1',
    version: {
      id: 'v1',
      number: 2,
      open: true,
      sections: [
        { skill: 'listening', questionCount: 50, durationSeconds: 3600, maxScore: 100 },
        { skill: 'reading', questionCount: 50, durationSeconds: 4200, maxScore: 100 },
      ],
      features: { explanations: true, transcripts: true, vocabularyDeckId: null },
      questionCount: 100,
      audioMode: null,
    },
    stats: { attempts: 3, closed: 2, correct: 64, answered: 92, questions: 100, durationMs: 18_760_000, lastActivityAt: '2026-12-08T10:00:00Z' },
    open: [],
    scopes: [
      { scope: 'full', closed: 2, best: 187, average: 176, trend: [{ attemptId: 'a1', submittedAt: '2026-12-01', totalScore: 165, maxScore: 200, level: 3 }, { attemptId: 'a2', submittedAt: '2026-12-08', totalScore: 181, maxScore: 200, level: 4 }] },
    ],
    recent: [],
    review: { hardest: null, mostSkipped: null },
    marks: { bookmarks: 0, notes: 0 },
    ...overrides,
  }
}

describe('startChoices (TPK-KIND-02 as amended 2026-12-17, TPK-CLI-10)', () => {
  it('opens a test as a mock of the whole paper or of one part, then as practice of one part', () => {
    expect(startChoices(overview())).toEqual([
      { mode: 'mock', skill: null, questions: 100, seconds: 7800, points: 200 },
      { mode: 'mock', skill: 'listening', questions: 50, seconds: 3600, points: 100 },
      { mode: 'mock', skill: 'reading', questions: 50, seconds: 4200, points: 100 },
      { mode: 'practice', skill: 'listening', questions: 50, seconds: 3600, points: 100 },
      { mode: 'practice', skill: 'reading', questions: 50, seconds: 4200, points: 100 },
    ])
  })

  it('opens a test of one part as the whole paper or as practice of that part', () => {
    const one = overview({ version: { ...overview().version, sections: [{ skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100 }], questionCount: 40 } })
    expect(startChoices(one)).toEqual([
      { mode: 'mock', skill: null, questions: 40, seconds: 3600, points: 100 },
      { mode: 'practice', skill: 'reading', questions: 40, seconds: 3600, points: 100 },
    ])
  })

  it('opens a practice exam as practice of one part', () => {
    expect(startChoices(overview({ kind: 'practice' })).map((choice) => [choice.mode, choice.skill])).toEqual([
      ['practice', 'listening'],
      ['practice', 'reading'],
    ])
  })
})

describe('overviewFigures', () => {
  it('reads the attempts, rates and time of the exam and the scores of the scope', () => {
    expect(overviewFigures(overview(), 'full')).toEqual({ attempts: 3, closed: 2, accuracy: 64, answerRate: 92, best: 187, average: 176, latest: 181, maxScore: 200, durationMs: 18_760_000, lastActivityAt: '2026-12-08T10:00:00Z' })
  })

  it('has no scores for a scope without a closed attempt', () => {
    expect(overviewFigures(overview(), 'reading')).toMatchObject({ best: null, average: null, latest: null })
  })

  it('has no rates before any attempt is submitted, rather than a rate of nothing', () => {
    const fresh = overview({ stats: { attempts: 1, closed: 0, correct: 0, answered: 0, questions: 0, durationMs: 0, lastActivityAt: null } })
    expect(overviewFigures(fresh, 'full')).toMatchObject({ accuracy: null, answerRate: null })
  })
})

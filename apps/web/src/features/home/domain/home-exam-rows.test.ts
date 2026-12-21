import { describe, expect, it } from 'vitest'

import { attemptProgress } from '@/features/exams'

import type { HomeExam } from './home-plan'
import { examRows } from './home-exam-rows'

const exam = (over: Partial<HomeExam> = {}): HomeExam => ({ openExamCount: 3, closedAttemptCount: 2, running: null, samples: [], ...over })
const running = { attemptId: 'at1', examTitle: 'TOPIK I kỳ 102', mode: 'mock' as const, skill: 'reading' as const, answeredCount: 22, questionCount: 70 }
const sample = (examId: string, taken: boolean) => ({ examId, title: `Đề ${examId}`, questionCount: 50, skills: ['reading' as const], taken })

describe('the Luyện thi TOPIK rows', () => {
  it('lists the running exam, untaken exams before taken ones up to the limit, then the history', () => {
    expect(examRows(exam({ running, samples: [sample('e1', true), sample('e2', false), sample('e3', false)] }))).toEqual([
      { kind: 'running', attemptId: 'at1', title: 'TOPIK I kỳ 102', progress: { answered: 22, total: 70, percent: (100 * 22) / 70 } },
      { kind: 'fresh', examId: 'e2', title: 'Đề e2', taken: false },
      { kind: 'fresh', examId: 'e3', title: 'Đề e3', taken: false },
      { kind: 'history', submitted: 2 },
    ])
  })

  it('fills remaining slots with taken exams when fewer untaken exams exist, and keeps the history (its count unknown when it cannot be read)', () => {
    expect(examRows(exam({ samples: [sample('e1', true)], closedAttemptCount: null }))).toEqual([
      { kind: 'fresh', examId: 'e1', title: 'Đề e1', taken: true },
      { kind: 'history', submitted: null },
    ])
    expect(examRows(exam({ samples: undefined }))).toEqual([{ kind: 'history', submitted: 2 }])
  })

  it('says the answered questions, the same figure as the hero bar (attemptProgress; M24 P2), never past the last', () => {
    expect(examRows(exam({ running }))[0]).toMatchObject({ progress: attemptProgress(running.answeredCount, running.questionCount) })
    expect(examRows(exam({ running: { ...running, answeredCount: 80 } }))[0]).toMatchObject({ progress: { answered: 70, total: 70, percent: 100 } })
    expect(examRows(exam({ running: { ...running, answeredCount: 0, questionCount: 0 } }))[0]).toMatchObject({ progress: { answered: 0, total: 0, percent: 0 } })
  })
})

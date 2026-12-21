import { describe, expect, it } from 'vitest'

import { parseOverview } from './exam-overview'

describe('parseOverview', () => {
  it('hydrates in-progress recent attempt counts from open attempts and section totals', () => {
    const overview = parseOverview({
      exam: { id: 'e1', code: 'TPK-1', title: 'Đề luyện 1' },
      format: { id: 'f1' },
      version: {
        id: 'v1',
        version: 1,
        open: true,
        sections: [
          { skill: 'listening', question_count: 20, duration_seconds: 1800, max_score: 40 },
          { skill: 'reading', question_count: 30, duration_seconds: 2400, max_score: 60 },
        ],
        features: { explanations: true, transcripts: true, vocabulary_deck_id: null },
        question_count: 50,
      },
      stats: { attempts: 1, closed: 0, correct: 0, answered: 0, questions: 0, duration_ms: 0, last_activity_at: null },
      open: [
        { attempt_id: 'att-1', mode: 'mock', skill: 'listening', started_at: '2026-12-01T00:00:00Z', deadline_at: null, answered: 5 },
      ],
      scopes: [],
      recent: [
        {
          attempt_id: 'att-1',
          version: 1,
          mode: 'mock',
          skill: 'listening',
          status: 'in_progress',
          started_at: '2026-12-01T00:00:00Z',
          submitted_at: null,
          total_score: null,
          max_score: null,
          correct_count: null,
          question_count: null,
          level: null,
          duration_ms: null,
        },
      ],
      review: { hardest: null, most_skipped: null },
      marks: { bookmarks: 0, notes: 0 },
    })

    expect(overview?.recent[0]).toMatchObject({
      attemptId: 'att-1',
      status: 'in_progress',
      answeredCount: 5,
      questionCount: 20,
    })
  })
})

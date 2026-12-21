import { describe, expect, it } from 'vitest'

import { intervalDaysOf, isMistakeDue, MISTAKE_SRS_INTERVAL_DAYS, nextMistakeState, sortMistakesForReview, summarizeMistakeVault, type MistakeVaultEntry } from './mistake-srs'

const NOW = '2026-12-16T00:00:00.000Z'
const NOW_MS = Date.parse(NOW)

function entry(overrides: Partial<MistakeVaultEntry> = {}): MistakeVaultEntry {
  return {
    id: 'm1',
    examId: 'e1',
    versionId: 'v1',
    questionRef: 'q1',
    skill: 'reading',
    box: 1,
    wrongCount: 1,
    streak: 0,
    nextReviewAt: NOW,
    lastWrongAt: '2026-12-10T00:00:00.000Z',
    lastReviewedAt: null,
    masteredAt: null,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...overrides,
  }
}

const daysLater = (days: number) => new Date(NOW_MS + days * 86_400_000).toISOString()

describe('mistake SRS', () => {
  it('uses 1, 3, 7, 14 and 30 days for boxes 1 to 5', () => {
    expect(MISTAKE_SRS_INTERVAL_DAYS).toEqual([1, 3, 7, 14, 30])
    expect([1, 2, 3, 4, 5].map(intervalDaysOf)).toEqual([1, 3, 7, 14, 30])
    expect(intervalDaysOf(0)).toBe(1)
    expect(intervalDaysOf(9)).toBe(30)
  })

  it('moves a right answer one box up, adds to the streak and schedules the box interval', () => {
    const next = nextMistakeState(entry({ box: 2, streak: 1 }), true, NOW)
    expect(next).toMatchObject({ box: 3, streak: 2, wrongCount: 1, masteredAt: null, nextReviewAt: daysLater(7), lastReviewedAt: NOW, updatedAt: NOW })
  })

  it('masters an entry from box 4 with three right answers in a row and keeps box 5 at most', () => {
    const mastered = nextMistakeState(entry({ box: 3, streak: 2 }), true, NOW)
    expect(mastered).toMatchObject({ box: 4, streak: 3, masteredAt: NOW, nextReviewAt: daysLater(14) })
    const top = nextMistakeState({ ...entry({ box: 5, streak: 4 }), masteredAt: '2026-12-01T00:00:00.000Z' }, true, NOW)
    expect(top).toMatchObject({ box: 5, streak: 5, masteredAt: '2026-12-01T00:00:00.000Z', nextReviewAt: daysLater(30) })
    expect(nextMistakeState(entry({ box: 4, streak: 0 }), true, NOW).masteredAt).toBeNull()
  })

  it('sends a wrong answer back to box 1 for tomorrow and clears mastery', () => {
    const next = nextMistakeState(entry({ box: 5, streak: 4, wrongCount: 2, masteredAt: NOW }), false, NOW)
    expect(next).toMatchObject({ box: 1, streak: 0, wrongCount: 3, masteredAt: null, nextReviewAt: daysLater(1), lastWrongAt: NOW })
  })

  it('is due when the review time has come and the entry is not mastered', () => {
    expect(isMistakeDue(entry({ nextReviewAt: NOW }), NOW_MS)).toBe(true)
    expect(isMistakeDue(entry({ nextReviewAt: daysLater(1) }), NOW_MS)).toBe(false)
    expect(isMistakeDue(entry({ masteredAt: NOW }), NOW_MS)).toBe(false)
  })

  it('summarizes totals, due, mastered and active entries per skill', () => {
    const entries = [
      entry({ id: 'a' }),
      entry({ id: 'b', skill: 'listening', nextReviewAt: daysLater(2) }),
      entry({ id: 'c', skill: 'listening', masteredAt: NOW }),
    ]
    expect(summarizeMistakeVault(entries, NOW_MS)).toEqual({
      total: 3,
      dueCount: 1,
      masteredCount: 1,
      activeCount: 2,
      bySkill: { listening: { total: 2, due: 0, mastered: 1 }, reading: { total: 1, due: 1, mastered: 0 } },
    })
  })

  it('puts due entries first, then lower boxes and more wrong answers', () => {
    const entries = [entry({ id: 'later', nextReviewAt: daysLater(3) }), entry({ id: 'done', masteredAt: NOW }), entry({ id: 'due-box2', box: 2 }), entry({ id: 'due-box1', wrongCount: 4 })]
    expect(sortMistakesForReview(entries, NOW_MS).map((item) => item.id)).toEqual(['due-box1', 'due-box2', 'later', 'done'])
  })
})

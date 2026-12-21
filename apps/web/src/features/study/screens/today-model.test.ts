import { describe, expect, it } from 'vitest'

import type { DeckWithSummary } from '@/features/catalogue'

import { todayDecksOf, todayStreakNote } from './today-model'

const summary = { cardCount: 0, newCount: 0, dueCount: 0, learnedCount: 0, progressPercent: 0, subDeckCount: 0, learningCount: 0, playableCount: 0, earlyLearningCount: 0, lateLearningCount: 0, coverCardId: null }

function deck(id: string, name: string, over: { parentId?: string | null; isHidden?: boolean; dueCount?: number; newCount?: number; first?: number } = {}): DeckWithSummary {
  return {
    id,
    parentId: over.parentId ?? null,
    firstLanguageId: over.first ?? 1,
    secondLanguageId: 2,
    firstName: name,
    secondName: '',
    author: null,
    place: null,
    note: null,
    link: null,
    isHidden: over.isHidden ?? false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    summary: { ...summary, dueCount: over.dueCount ?? 0, newCount: over.newCount ?? 0 },
    coverText: null,
  } as DeckWithSummary
}

describe('todayDecksOf', () => {
  it('keeps the visible root decks with their counts (sub-decks are counted in the root summary)', () => {
    const decks = [deck('a', 'Món ăn', { dueCount: 6, newCount: 2 }), deck('b', 'Con', { parentId: 'a', dueCount: 3 }), deck('c', 'Ẩn', { isHidden: true, dueCount: 9 }), deck('d', 'Business', { dueCount: 3, first: 3 })]
    expect(todayDecksOf(decks, 'vi')).toEqual([
      { id: 'd', name: 'Business', firstLanguageId: 3, secondLanguageId: 2, dueCount: 3, newCount: 0 },
      { id: 'a', name: 'Món ăn', firstLanguageId: 1, secondLanguageId: 2, dueCount: 6, newCount: 2 },
    ])
  })

  it('is empty without decks', () => {
    expect(todayDecksOf([], 'vi')).toEqual([])
  })
})

describe('todayStreakNote', () => {
  const base = { current: 0, longest: 0, longestRange: null, studiedToday: false, week: [] }

  it('says nothing more before the first study day (the title invites to start)', () => {
    expect(todayStreakNote(base)).toEqual({ kind: 'none' })
  })

  it('nudges to keep a running streak while today is not studied', () => {
    expect(todayStreakNote({ ...base, current: 4, longest: 9, longestRange: { from: '2026-11-01', to: '2026-11-09' } })).toEqual({ kind: 'keep' })
  })

  it('nudges to start again when the streak broke', () => {
    expect(todayStreakNote({ ...base, current: 0, longest: 9, longestRange: { from: '2026-11-01', to: '2026-11-09' } })).toEqual({ kind: 'restart' })
  })

  it('shows the record once today is studied', () => {
    const range = { from: '2026-11-01', to: '2026-11-09' }
    expect(todayStreakNote({ ...base, current: 15, longest: 32, longestRange: range, studiedToday: true })).toEqual({ kind: 'best', longest: 32, range })
  })
})

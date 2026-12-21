import { describe, expect, it } from 'vitest'

import type { CardSrsState } from '@/features/srs/domain/card-state'

import { DECK_NAME_MAX_LENGTH, deckDisplayName, normalizeDeckDraft } from './deck-draft'
import { summarizeDecks } from './deck-summary'
import { childrenByParent, isInParentCycle, selectableParentIds, subtreeIds, wouldCreateCycle } from './deck-tree'

const base = { firstName: 'IELTS Verbs', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null }

describe('normalizeDeckDraft', () => {
  it('trims names and turns blank optional fields into null', () => {
    const result = normalizeDeckDraft({ ...base, firstName: '  IELTS Verbs ', note: '   ', link: ' https://x.example ' })
    expect(result).toEqual({
      ok: true,
      value: { ...base, author: null, place: null, note: null, link: 'https://x.example', illustrationKey: null },
    })
  })

  it('needs at least one non-blank name, like the database check', () => {
    expect(normalizeDeckDraft({ ...base, firstName: '  ', secondName: '' })).toEqual({ ok: false, error: ['name_required'] })
    expect(normalizeDeckDraft({ ...base, firstName: '', secondName: 'Động từ' }).ok).toBe(true)
  })

  it('caps each trimmed name at DECK_NAME_MAX_LENGTH characters, counted like char_length', () => {
    const longest = 'a'.repeat(DECK_NAME_MAX_LENGTH)
    expect(normalizeDeckDraft({ ...base, firstName: `  ${longest}  ` }).ok).toBe(true)
    expect(normalizeDeckDraft({ ...base, secondName: `${longest}b` })).toEqual({ ok: false, error: ['name_too_long'] })
    expect(normalizeDeckDraft({ ...base, firstName: '😀'.repeat(DECK_NAME_MAX_LENGTH) }).ok).toBe(true)
  })

  it('needs both languages', () => {
    expect(normalizeDeckDraft({ ...base, firstLanguageId: 0, secondLanguageId: Number.NaN })).toEqual({
      ok: false,
      error: ['first_language_required', 'second_language_required'],
    })
  })

  it('shows the first-language name, else the second', () => {
    expect(deckDisplayName({ firstName: '', secondName: 'Động từ' })).toBe('Động từ')
  })
})

const tree = [
  { id: 'root', parentId: null },
  { id: 'a', parentId: 'root' },
  { id: 'a1', parentId: 'a' },
  { id: 'b', parentId: 'root' },
  { id: 'other', parentId: null },
  { id: 'orphan', parentId: 'missing' },
]

describe('deck tree', () => {
  it('collects a subtree depth-first', () => {
    expect(new Set(subtreeIds('root', tree))).toEqual(new Set(['root', 'a', 'a1', 'b']))
    expect(subtreeIds('a1', tree)).toEqual(['a1'])
  })

  it('detects moves that would create a cycle', () => {
    expect(wouldCreateCycle('a', 'a', tree)).toBe(true)
    expect(wouldCreateCycle('root', 'a1', tree)).toBe(true)
    expect(wouldCreateCycle('a1', 'b', tree)).toBe(false)
    expect(wouldCreateCycle('a', null, tree)).toBe(false)
  })

  it('offers every deck except itself and its descendants as a parent', () => {
    expect(selectableParentIds('a', tree)).toEqual(['root', 'b', 'other', 'orphan'])
    expect(selectableParentIds(null, tree)).toHaveLength(tree.length)
  })

  it('treats a deck whose parent is unknown as a root and survives corrupt cycles', () => {
    expect(subtreeIds('orphan', tree)).toEqual(['orphan'])
    const looped = [
      { id: 'x', parentId: 'y' },
      { id: 'y', parentId: 'x' },
    ]
    expect(new Set(subtreeIds('x', looped))).toEqual(new Set(['x', 'y']))
    expect(childrenByParent(looped).get(null)?.map((deck) => deck.id)).toEqual(['x'])
    expect(childrenByParent([{ id: 's', parentId: 's' }]).get(null)?.map((deck) => deck.id)).toEqual(['s'])
    expect(new Set(subtreeIds('y', looped))).toEqual(new Set(['x', 'y']))
    expect(new Set(subtreeIds('x', looped))).toEqual(new Set(['x', 'y']))
    expect(isInParentCycle('x', looped)).toBe(true)
    expect(isInParentCycle('y', looped)).toBe(true)
    expect(isInParentCycle('z', [...looped, { id: 'z', parentId: 'x' }])).toBe(false)
    expect(isInParentCycle('s', [{ id: 's', parentId: 's' }])).toBe(true)
    expect(isInParentCycle('orphan', tree)).toBe(false)
  })
})

describe('summarizeDecks (BR-CAT-01/03)', () => {
  const now = new Date('2026-11-10T12:00:00.000Z')
  const old = '2026-01-01T00:00:00.000Z'
  let nextCard = 0
  const card = (deckId: string, overrides: Partial<CardSrsState>, extra: { id?: string; createdAt?: string } = {}) => ({
    id: extra.id ?? `card-${(nextCard += 1)}`,
    deckId,
    createdAt: extra.createdAt ?? old,
    state: { isExcluded: false, boxPosition: 0, reviewIntervalMs: 0, progressPercent: 0, lastAnsweredAt: old, ...overrides } as CardSrsState,
  })

  it('weights progress by card, adds visible sub-decks, skips hidden ones and excluded cards', () => {
    const decks = [
      { id: 'root', parentId: null, isHidden: false },
      { id: 'child', parentId: 'root', isHidden: false },
      { id: 'hidden', parentId: 'root', isHidden: true },
    ]
    const cards = [
      card('root', { boxPosition: 100, progressPercent: 100 }),
      card('root', { boxPosition: 0, progressPercent: 0 }),
      card('child', { boxPosition: 3, progressPercent: 37, reviewIntervalMs: 1000 }, { id: 'due' }),
      card('child', { boxPosition: 3, progressPercent: 37, isExcluded: true }),
      card('hidden', { boxPosition: 100, progressPercent: 100 }),
    ]
    const summaries = summarizeDecks(decks, cards, now)
    expect(summaries.get('root')).toEqual({
      cardCount: 4,
      newCount: 1,
      dueCount: 1,
      learnedCount: 1,
      progressPercent: Math.round((100 + 0 + 37) / 3),
      subDeckCount: 1,
      learningCount: 1,
      playableCount: 3,
      earlyLearningCount: 1,
      lateLearningCount: 0,
      coverCardId: 'due',
    })
    expect(summaries.get('hidden')).toMatchObject({ cardCount: 1, progressPercent: 100 })
  })

  it('gives every deck of a parent cycle the cards of the whole cycle and what hangs below it', () => {
    const decks = [
      { id: 'x', parentId: 'y', isHidden: false },
      { id: 'y', parentId: 'x', isHidden: false },
      { id: 'z', parentId: 'y', isHidden: false },
    ]
    const cards = [card('x', {}), card('y', {}), card('z', {})]
    const summaries = summarizeDecks(decks, cards, now)
    expect(summaries.get('x')).toMatchObject({ cardCount: 3, subDeckCount: 1 })
    expect(summaries.get('y')).toMatchObject({ cardCount: 3, subDeckCount: 1 })
    expect(summaries.get('z')).toMatchObject({ cardCount: 1, subDeckCount: 0 })
  })

  it('splits learning cards into boxes 1..4 and boxes 5..7, which add up to the learning count', () => {
    const decks = [
      { id: 'root', parentId: null, isHidden: false },
      { id: 'child', parentId: 'root', isHidden: false },
    ]
    const cards = [
      card('root', { boxPosition: 1 }),
      card('root', { boxPosition: 4 }),
      card('root', { boxPosition: 5 }),
      card('child', { boxPosition: 7 }),
      card('child', { boxPosition: 7, isExcluded: true }),
      card('child', { boxPosition: 0 }),
      card('child', { boxPosition: 100 }),
    ]
    expect(summarizeDecks(decks, cards, now).get('root')).toMatchObject({
      learningCount: 4,
      earlyLearningCount: 2,
      lateLearningCount: 2,
      newCount: 1,
      learnedCount: 1,
    })
  })

  describe('cover card', () => {
    const decks = [
      { id: 'root', parentId: null, isHidden: false },
      { id: 'child', parentId: 'root', isHidden: false },
      { id: 'hidden', parentId: 'root', isHidden: true },
    ]
    const day = 86_400_000

    it('is the card due first, over the visible sub-decks', () => {
      const cards = [
        card('root', { boxPosition: 0 }, { id: 'new', createdAt: '2025-01-01T00:00:00.000Z' }),
        card('root', { boxPosition: 2, reviewIntervalMs: day, lastAnsweredAt: '2026-11-05T00:00:00.000Z' }, { id: 'due-later' }),
        card('child', { boxPosition: 2, reviewIntervalMs: day, lastAnsweredAt: '2026-11-01T00:00:00.000Z' }, { id: 'due-first' }),
        card('hidden', { boxPosition: 2, reviewIntervalMs: day, lastAnsweredAt: '2026-01-01T00:00:00.000Z' }, { id: 'due-hidden' }),
      ]
      const summaries = summarizeDecks(decks, cards, now)
      expect(summaries.get('root')?.coverCardId).toBe('due-first')
      expect(summaries.get('hidden')?.coverCardId).toBe('due-hidden')
    })

    it('is the oldest new card when nothing is due, and ties go to the lower id', () => {
      const cards = [
        card('root', { boxPosition: 100 }, { id: 'learned', createdAt: '2024-01-01T00:00:00.000Z' }),
        card('root', { boxPosition: 0 }, { id: 'new-b', createdAt: '2025-06-01T00:00:00.000Z' }),
        card('child', { boxPosition: 0 }, { id: 'new-a', createdAt: '2025-06-01T00:00:00.000Z' }),
        card('child', { boxPosition: 0 }, { id: 'new-late', createdAt: '2025-07-01T00:00:00.000Z' }),
      ]
      expect(summarizeDecks(decks, cards, now).get('root')?.coverCardId).toBe('new-a')
    })

    it('is the oldest card that is not excluded when nothing is left to study, and null without cards', () => {
      const cards = [
        card('root', { boxPosition: 100, isExcluded: true }, { id: 'excluded', createdAt: '2023-01-01T00:00:00.000Z' }),
        card('root', { boxPosition: 100 }, { id: 'learned-old', createdAt: '2024-01-01T00:00:00.000Z' }),
        card('root', { boxPosition: 100 }, { id: 'learned-new', createdAt: '2025-01-01T00:00:00.000Z' }),
      ]
      const summaries = summarizeDecks(decks, cards, now)
      expect(summaries.get('root')?.coverCardId).toBe('learned-old')
      expect(summaries.get('child')?.coverCardId).toBeNull()
    })
  })

  it('gives an empty deck zero progress', () => {
    expect(summarizeDecks([{ id: 'd', parentId: null, isHidden: false }], [], now).get('d')).toMatchObject({
      cardCount: 0,
      progressPercent: 0,
    })
  })
})

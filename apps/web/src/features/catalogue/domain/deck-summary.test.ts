import { describe, expect, it } from 'vitest'

import { SRS_LEARNED_POSITION, SRS_NEW_POSITION, type SrsBoxPosition } from '@/features/srs'

import { deckLearnedPercent, summarizeDecks, type CardForSummary } from './deck-summary'

const NOW = new Date('2026-12-11T09:00:00Z')
const card = (id: string, deckId: string, box: SrsBoxPosition | null, { excluded = false, progress = 0 } = {}): CardForSummary => ({
  id,
  deckId,
  createdAt: '2026-12-01T00:00:00Z',
  state: { isExcluded: excluded, boxPosition: box, reviewIntervalMs: 86_400_000 * 30, progressPercent: progress, lastAnsweredAt: '2026-12-10T00:00:00Z' },
})

describe('deckLearnedPercent', () => {
  it('counts the learnt cards of the deck and its visible sub-decks over the cards that are not excluded', () => {
    const decks = [
      { id: 'root', parentId: null, isHidden: false },
      { id: 'child', parentId: 'root', isHidden: false },
      { id: 'hidden', parentId: 'root', isHidden: true },
    ]
    const cards = [
      card('a', 'root', SRS_LEARNED_POSITION, { progress: 100 }),
      card('b', 'root', 3, { progress: 40 }),
      card('c', 'child', SRS_LEARNED_POSITION, { progress: 100 }),
      card('d', 'child', SRS_NEW_POSITION),
      card('e', 'child', SRS_LEARNED_POSITION, { excluded: true, progress: 100 }),
      card('f', 'hidden', SRS_LEARNED_POSITION, { progress: 100 }),
    ]
    const summaries = summarizeDecks(decks, cards, NOW)
    expect(deckLearnedPercent(summaries.get('root')!)).toBe(50)
    expect(deckLearnedPercent(summaries.get('child')!)).toBe(50)
    expect(summaries.get('root')!.progressPercent).not.toBe(50)
  })

  it('leaves a card not yet in a box out of the count, as it leaves out an excluded card (M24 review R5)', () => {
    const decks = [{ id: 'd', parentId: null, isHidden: false }]
    const cards = [card('a', 'd', SRS_LEARNED_POSITION, { progress: 100 }), card('b', 'd', SRS_NEW_POSITION), card('u', 'd', null)]
    const summary = summarizeDecks(decks, cards, NOW).get('d')!
    expect(summary.cardCount).toBe(3)
    expect(summary.newCount).toBe(1)
    expect(deckLearnedPercent(summary)).toBe(50)
  })

  it('rounds to a whole percent and is 0 for a deck with nothing to study', () => {
    expect(deckLearnedPercent({ learnedCount: 1, learningCount: 0, newCount: 2 })).toBe(33)
    expect(deckLearnedPercent({ learnedCount: 96, learningCount: 84, newCount: 60 })).toBe(40)
    expect(deckLearnedPercent({ learnedCount: 0, learningCount: 0, newCount: 0 })).toBe(0)
  })
})

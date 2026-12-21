import { describe, expect, it } from 'vitest'

import type { HomeNext } from './home-plan'
import { nextCardSource } from './next-card'

const review: HomeNext = { kind: 'review', count: 16, deckCount: 2, target: { kind: 'today' }, decks: [{ id: 'd1', name: 'Món ăn', count: 10 }, { id: 'd2', name: 'Business', count: 6 }] }
const learn: HomeNext = { kind: 'learn', count: 5, deckCount: 1, target: { kind: 'deck', deckId: 'd3' }, decks: [{ id: 'd3', name: 'Du lịch', count: 5 }] }
const coverOf = (deckId: string) => (deckId === 'd1' ? 'card-due' : null)

describe('the card on the slide of due or new cards', () => {
  it('is the first due card of the deck with the most due cards', () => {
    expect(nextCardSource(review, coverOf)).toEqual({ kind: 'card', cardId: 'card-due', deckName: 'Món ăn' })
  })

  it('is the next new card of the deck with the most new cards', () => {
    expect(nextCardSource(learn, coverOf)).toEqual({ kind: 'first-new', deckId: 'd3', deckName: 'Du lịch' })
  })

  it('is the card the learner stopped at, on the slide of an unfinished session', () => {
    const resume: HomeNext = { kind: 'resume', session: { deckId: 'd1', languagePair: null, deckName: 'Món ăn', step: 'fill', doneCards: 4, totalCards: 5, learningPercent: 80, cardId: 'card-at' } }
    expect(nextCardSource(resume, coverOf)).toEqual({ kind: 'card', cardId: 'card-at', deckName: 'Món ăn' })
    expect(nextCardSource({ ...resume, session: { ...resume.session, cardId: null } }, coverOf)).toBeNull()
  })

  it('is none when the deck has no card to show or the slide is not about cards', () => {
    expect(nextCardSource({ ...review, decks: [{ id: 'd2', name: 'Business', count: 6 }] }, coverOf)).toBeNull()
    expect(nextCardSource({ ...learn, decks: [] }, coverOf)).toBeNull()
    expect(nextCardSource({ kind: 'start' }, coverOf)).toBeNull()
  })
})

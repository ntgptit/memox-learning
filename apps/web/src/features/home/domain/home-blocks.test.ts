import { describe, expect, it } from 'vitest'

import { curatedPreview, studyingDecks, type CuratedSource, type HomeStudyingDeck } from './home-blocks'

const deck = (id: string, over: Partial<HomeStudyingDeck> = {}): HomeStudyingDeck => ({ id, name: `Deck ${id}`, pair: 'EN → VI', termLang: 'en', illustrationKey: null, cardCount: 10, progressPercent: 0, learnedPercent: 0, inProgressPercent: 0, dueCount: 0, newCount: 0, ...over })

describe('the decks you are studying', () => {
  it('leaves out decks with no cards', () => {
    expect(studyingDecks([deck('a', { cardCount: 0 }), deck('b')]).map((d) => d.id)).toEqual(['b'])
  })

  it('puts the decks with the most cards due first, then the further along, a tie in list order', () => {
    const list = [deck('a', { dueCount: 2, progressPercent: 10 }), deck('b', { dueCount: 9 }), deck('c', { progressPercent: 70 }), deck('d', { progressPercent: 70 }), deck('e', { dueCount: 2, progressPercent: 50 })]
    expect(studyingDecks(list).map((d) => d.id)).toEqual(['b', 'e', 'a', 'c', 'd'])
  })

  it('keeps every deck with cards by default, or the limit it is given', () => {
    const list = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => deck(id))
    expect(studyingDecks(list)).toHaveLength(6)
    expect(studyingDecks(list, 2)).toHaveLength(2)
  })

  it('is empty when no deck has cards', () => {
    expect(studyingDecks([])).toEqual([])
  })
})

describe('the curated decks to explore', () => {
  const source = (id: string, over: Partial<CuratedSource> = {}): CuratedSource => ({ id, firstLanguageId: 1, secondLanguageId: 2, firstName: `Bộ ${id}`, secondName: `Deck ${id}`, description: '', cardCount: 100, ...over })
  const langOf = (id: number) => (id === 1 ? 'ko' : 'vi')

  it('takes the first three of the library, in its order', () => {
    expect(curatedPreview(['a', 'b', 'c', 'd', 'e'].map((id) => source(id)), langOf).map((d) => d.id)).toEqual(['a', 'b', 'c'])
  })

  it('names a deck by its first name in its language, or its second when the first is empty', () => {
    const decks = curatedPreview([source('a'), source('b', { firstName: '  ' })], langOf)
    expect(decks.map((d) => [d.name, d.nameLang])).toEqual([['Bộ a', 'ko'], ['Deck b', 'vi']])
  })

  it('describes a deck by its other name, else its description, and keeps the card count', () => {
    const decks = curatedPreview([source('a', { secondName: 'Ở sân bay', cardCount: 40 }), source('b', { secondName: '', description: 'Gọi đồ ở quán cà phê' }), source('c', { firstName: '', secondName: 'Only', description: '' })], langOf)
    expect(decks.map((d) => [d.detail, d.cardCount])).toEqual([['Ở sân bay', 40], ['Gọi đồ ở quán cà phê', 100], [null, 100]])
  })
})

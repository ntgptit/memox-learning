import { describe, expect, it } from 'vitest'

import type { CardWithSides } from '@/features/catalogue'

import { DECK_SEARCH_LIMIT, searchDecks, searchRows, SEARCH_LIMIT, searchScope } from './search-model'

const side = (text: string) => ({ id: `s-${text}`, text, transcription: null, example: null, note: null, genderIds: [] }) as unknown as CardWithSides['first']

function card(id: string, deckId: string, word: string, meaning: string, boxPosition: CardWithSides['boxPosition'] = null): CardWithSides {
  return { id, deckId, partOfSpeechId: null, first: side(word), second: side(meaning), boxPosition, isExcluded: false, isUnboxed: false, lastAnsweredAt: null, reviewIntervalMs: null, createdAt: '', updatedAt: '' }
}

const decks = [
  { id: 'food', parentId: null, isHidden: false, firstName: 'Món ăn Hàn Quốc', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
  { id: 'soups', parentId: 'food', isHidden: false, firstName: 'Canh', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
  { id: 'hidden', parentId: 'food', isHidden: true, firstName: 'Ẩn', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
  { id: 'trip', parentId: null, isHidden: false, firstName: '', secondName: 'Seoul trip', firstLanguageId: 1, secondLanguageId: 2 },
]
const languages = [
  { id: 1, code: 'ko' },
  { id: 2, code: 'vi' },
]

describe('searchRows (S22, SCR-C-SEARCH)', () => {
  it('names each card by its word, meaning, deck and the language of its front, with its mastery', () => {
    const rows = searchRows([card('c1', 'food', '김치', 'kim chi', 100), card('c2', 'trip', '김치전', 'bánh xèo kim chi', 3)], decks, languages)
    expect(rows).toEqual([
      { id: 'c1', deckId: 'food', word: '김치', meaning: 'kim chi', deckName: 'Món ăn Hàn Quốc', lang: 'ko', masteryPercent: 100 },
      { id: 'c2', deckId: 'trip', word: '김치전', meaning: 'bánh xèo kim chi', deckName: 'Seoul trip', lang: 'ko', masteryPercent: 43 },
    ])
  })

  it('keeps the first SEARCH_LIMIT cards and says there were more (ST-C-SEARCH-TOO-MANY)', () => {
    const many = Array.from({ length: SEARCH_LIMIT + 1 }, (_, index) => card(`c${index}`, 'food', `w${index}`, 'm'))
    expect(searchRows(many, decks, languages)).toHaveLength(SEARCH_LIMIT)
  })
})

describe('searchScope (ST-C-SEARCH-SCOPE-DECK, ST-C-SEARCH-SCOPE-GONE, ACT-C-SEARCH-SCOPE)', () => {
  it('searches the deck it was opened from and its visible sub-decks, unless every card is chosen', () => {
    expect(searchScope('food', undefined, decks)).toEqual({ available: true, inDeck: true, deckIds: ['food', 'soups'] })
    expect(searchScope('food', 'all', decks)).toEqual({ available: true, inDeck: false, deckIds: undefined })
  })

  it('searches every card without a deck, or when the deck is gone', () => {
    expect(searchScope(undefined, undefined, decks)).toEqual({ available: false, inDeck: false, deckIds: undefined })
    expect(searchScope('gone', undefined, decks)).toEqual({ available: false, inDeck: false, deckIds: undefined })
  })
})

describe('searchDecks (S22, SCR-C-SEARCH)', () => {
  it('finds visible decks matching the query without accents and respects deck scope', () => {
    const found = searchDecks('mon an', decks, languages)
    expect(found).toEqual({
      decks: [{ id: 'food', name: 'Món ăn Hàn Quốc', pairLabel: 'KO → VI', cardCount: 0, isFolder: true, illustrationKey: null }],
      moreDecks: false,
    })
    expect(searchDecks('an', decks, languages).decks.map((item) => item.id)).toEqual(['food'])
    expect(searchDecks('seoul', decks, languages, ['food', 'soups'])).toEqual({ decks: [], moreDecks: false })
    expect(searchDecks('seoul', decks, languages).decks).toEqual([
      { id: 'trip', name: 'Seoul trip', pairLabel: 'KO → VI', cardCount: 0, isFolder: false, illustrationKey: null },
    ])
  })

  it('matches letter boundaries after digits like catalogue search (AB in Bài 3ABC)', () => {
    const numbered = [{ id: 'n1', parentId: null, isHidden: false, firstName: 'Bài 3ABC', secondName: '', firstLanguageId: 1, secondLanguageId: 2 }]
    expect(searchDecks('AB', numbered, languages).decks.map((item) => item.id)).toEqual(['n1'])
    expect(searchDecks('3', numbered, languages).decks.map((item) => item.id)).toEqual(['n1'])
    expect(searchDecks('BC', numbered, languages).decks).toEqual([])
  })

  it('caps matching decks at DECK_SEARCH_LIMIT and reports truncation', () => {
    const many = Array.from({ length: DECK_SEARCH_LIMIT + 2 }, (_, index) => ({
      id: `d-${index}`,
      parentId: null,
      isHidden: false,
      firstName: `TOPIK ${index + 1}`,
      secondName: '',
      firstLanguageId: 1,
      secondLanguageId: 2,
    }))
    const result = searchDecks('topik', many, languages)
    expect(result.decks).toHaveLength(DECK_SEARCH_LIMIT)
    expect(result.moreDecks).toBe(true)
  })

  it('keeps hidden-only parents as folders and treats legacy mixed parents with own cards as decks', () => {
    const mixed = [
      { id: 'hidden-parent', parentId: null, isHidden: false, firstName: 'Bộ ẩn con', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
      { id: 'hidden-child', parentId: 'hidden-parent', isHidden: true, firstName: 'Con ẩn', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
      { id: 'legacy-parent', parentId: null, isHidden: false, firstName: 'Bộ hỗn hợp', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
      { id: 'legacy-child', parentId: 'legacy-parent', isHidden: false, firstName: 'Con hỗn hợp', secondName: '', firstLanguageId: 1, secondLanguageId: 2 },
    ]
    const withCards = new Set(['hidden-child', 'legacy-parent', 'legacy-child'])
    expect(searchDecks('an con', mixed, languages, undefined, withCards).decks[0]?.isFolder).toBe(true)
    expect(searchDecks('hon hop', mixed, languages, undefined, withCards).decks[0]?.isFolder).toBe(false)
  })
})

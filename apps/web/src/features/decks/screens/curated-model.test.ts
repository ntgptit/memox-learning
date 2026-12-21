import { describe, expect, it } from 'vitest'

import type { DeckPreview, LibraryDeck } from '@/features/curated'

import { libraryTags, libraryTiles, previewModel } from './curated-model'

const deck = (id: string, overrides: Partial<LibraryDeck> = {}): LibraryDeck => ({
  id,
  firstLanguageId: 3,
  secondLanguageId: 2,
  firstName: '공항에서',
  secondName: 'Ở sân bay',
  description: '',
  version: 1,
  cardCount: 40,
  sourceName: 'MemoX',
  tags: [],
  myCopies: 0,
  myLatestVersion: null,
  ...overrides,
})
const codes = new Map([
  [2, 'vi'],
  [3, 'ko'],
])

describe('libraryTiles (S20, SCR-C-CURATED-LIBRARY)', () => {
  it('names a deck by its first-language word on the cover and its other name under it, with the pair and the cards', () => {
    expect(libraryTiles([deck('a')], codes, null)).toEqual([
      { id: 'a', word: '공항에서', wordLang: 'ko', title: 'Ở sân bay', pair: 'KO → VI', cardCount: 40, added: false, newer: false },
    ])
  })

  it('falls back to the one name a deck has, and marks what the learner took', () => {
    const [only, taken, older] = libraryTiles(
      [deck('b', { firstName: '', secondName: 'Bốn mùa' }), deck('c', { myCopies: 1, myLatestVersion: 1 }), deck('d', { version: 2, myCopies: 1, myLatestVersion: 1 })],
      codes,
      null,
    )
    expect(only).toMatchObject({ word: 'Bốn mùa', wordLang: 'vi', title: 'Bốn mùa' })
    expect(taken).toMatchObject({ added: true, newer: false })
    expect(older).toMatchObject({ added: true, newer: true })
  })

  it('lists the decks of a tag only (ACT-C-CURATED-LIBRARY-TAG), and the tags in first-seen order without repeats', () => {
    const library = [deck('a', { tags: [{ kind: 'topic', name: 'Du lịch' }] }), deck('b', { tags: [{ kind: 'level', name: 'TOPIK I' }, { kind: 'topic', name: 'Du lịch' }] }), deck('c')]
    expect(libraryTags(library)).toEqual(['Du lịch', 'TOPIK I'])
    expect(libraryTiles(library, codes, 'TOPIK I').map((tile) => tile.id)).toEqual(['b'])
    expect(libraryTiles(library, codes, null)).toHaveLength(3)
  })
})

describe('previewModel (S21, SCR-C-CURATED-PREVIEW)', () => {
  const preview: DeckPreview = {
    id: 'a',
    firstLanguageId: 3,
    secondLanguageId: 2,
    firstName: '공항에서',
    secondName: 'Ở sân bay',
    description: '',
    version: 2,
    sourceName: 'MemoX',
    cardCount: 40,
    cards: [{ firstText: '여권', firstTranscription: null, firstExample: null, secondText: 'hộ chiếu', secondTranscription: null, secondExample: null }],
  }

  it('reads the name, counts, source, version and the first cards, with the copies the learner has (ST-C-CURATED-PREVIEW-LOADED)', () => {
    expect(previewModel(preview, deck('a', { version: 2, myCopies: 1, myLatestVersion: 1, tags: [{ kind: 'topic', name: 'Du lịch' }] }), codes)).toEqual({
      id: 'a',
      word: '공항에서',
      wordLang: 'ko',
      title: '공항에서',
      subtitle: 'Ở sân bay',
      pair: 'KO → VI',
      cardCount: 40,
      sourceName: 'MemoX',
      version: 2,
      tags: ['Du lịch'],
      copies: 1,
      olderCopy: true,
      cards: [{ word: '여권', meaning: 'hộ chiếu' }],
      meaningLang: 'vi',
    })
  })

  it('has no copies when the library entry is not known', () => {
    expect(previewModel(preview, undefined, codes)).toMatchObject({ copies: 0, olderCopy: false, tags: [] })
  })
})

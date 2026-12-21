import { describe, expect, it } from 'vitest'

import { deckLanguageNames } from './deck-language-names'

describe('deckLanguageNames', () => {
  it('names the two sides of a deck whatever form the ids come back in (SQLite may hand an id back as text)', () => {
    const catalogue = [
      { id: '1' as unknown as number, name: 'English' },
      { id: 2, name: 'Vietnamese' },
    ]
    expect(deckLanguageNames(catalogue, { firstLanguageId: 1, secondLanguageId: '2' as unknown as number }, 'vi')).toEqual({ first: 'English', second: 'Vietnamese', pair: 'English → Vietnamese' })
  })

  it('leaves out a language not in the catalogue yet', () => {
    expect(deckLanguageNames([{ id: 1, name: 'English' }], { firstLanguageId: 1, secondLanguageId: 9 }, 'vi')).toEqual({ first: 'English', second: '', pair: 'English' })
  })

  it('names the pair in the interface language and keeps the catalogue names for the CSV header (defect 2026-12-10-deck-form-language-names-from-database-again)', () => {
    const catalogue = [
      { id: 1, name: 'Korean', code: 'ko' },
      { id: 2, name: 'Vietnamese', code: 'vi' },
    ]
    expect(deckLanguageNames(catalogue, { firstLanguageId: 1, secondLanguageId: 2 }, 'vi')).toEqual({ first: 'Korean', second: 'Vietnamese', pair: 'Tiếng Hàn → Tiếng Việt' })
  })
})

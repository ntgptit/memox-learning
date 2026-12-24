import { describe, expect, it } from 'vitest'

import { explanationLanguageIdOf } from './explanation-language'

const EN = { languageId: 4, code: 'en' }
const VI = { languageId: 2, code: 'vi' }

describe('explanationLanguageIdOf', () => {
  it('keeps the language the reader picked for this book', () => {
    expect(explanationLanguageIdOf([EN, VI], 4, 'vi')).toBe(4)
  })

  it('starts with the interface language when nothing was picked', () => {
    expect(explanationLanguageIdOf([EN, VI], null, 'vi')).toBe(2)
    expect(explanationLanguageIdOf([VI, { languageId: 9, code: 'EN-us' }], null, 'en')).toBe(9)
  })

  it('takes the first language of the book when it lacks the interface language', () => {
    expect(explanationLanguageIdOf([EN, VI], null, 'ko')).toBe(4)
  })

  it('ignores a picked language the book no longer has', () => {
    expect(explanationLanguageIdOf([EN, VI], 77, 'vi')).toBe(2)
  })

  it('has nothing to pick in a book without translations', () => {
    expect(explanationLanguageIdOf([], 2, 'vi')).toBeNull()
  })
})

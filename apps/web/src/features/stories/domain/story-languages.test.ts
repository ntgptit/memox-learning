import { describe, expect, it } from 'vitest'

import { readingLanguageOf, removedLanguageIds } from './story-languages'

describe('readingLanguageOf', () => {
  it('picks the story language that matches the interface language', () => {
    expect(readingLanguageOf([{ id: 7, code: 'vi' }, { id: 2, code: 'en-US' }], 'en')).toEqual({ id: 2, code: 'en-US' })
  })

  it('falls back to the main language when none matches', () => {
    expect(readingLanguageOf([{ id: 7, code: 'vi' }], 'en')).toEqual({ id: 7, code: 'vi' })
  })

  it('compares the part before the dash, ignoring case', () => {
    expect(readingLanguageOf([{ id: 7, code: 'vi' }, { id: 2, code: 'EN' }], 'en')).toEqual({ id: 2, code: 'EN' })
    expect(readingLanguageOf([{ id: 7, code: 'vi' }, { id: 2, code: 'en' }], 'en-GB')).toEqual({ id: 2, code: 'en' })
    expect(readingLanguageOf([{ id: 3, code: 'vie' }, { id: 7, code: 'vi-x' }], 'vi')).toEqual({ id: 7, code: 'vi-x' })
  })

  it('has no reading language for a story without translations', () => {
    expect(readingLanguageOf([], 'vi')).toBeNull()
  })
})

describe('removedLanguageIds', () => {
  it('lists the saved languages the draft no longer has (STY-72)', () => {
    expect(removedLanguageIds([7, 2], [7])).toEqual([2])
    expect(removedLanguageIds([7], [7, 2])).toEqual([])
    expect(removedLanguageIds([7, 2], [2, 7])).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'

import { chapterInLanguage, parseTitleTranslations, withChapterTitlesIn } from './chapter-title'
import type { EbookChapterSummary } from './ebook-models'

const CHAPTER: EbookChapterSummary = {
  id: 'ch-3',
  ebookId: 'eb-1',
  chapterNumber: 3,
  title: 'Tenses',
  titleTranslations: { en: 'Tenses', vi: 'Thì' },
  pageLabelRange: null,
  publishedRevisionId: 'rev-3',
  estimatedSizeBytes: null,
  completionPct: 0,
  lastReadAt: null,
}

describe('parseTitleTranslations', () => {
  it('reads the text of the local database and the object of the server alike', () => {
    expect(parseTitleTranslations('{"vi":"Thì"}')).toEqual({ vi: 'Thì' })
    expect(parseTitleTranslations({ vi: 'Thì' })).toEqual({ vi: 'Thì' })
  })

  it('leaves out blank titles and answers with no titles for anything unreadable', () => {
    expect(parseTitleTranslations({ vi: ' ', en: 'Tenses', ko: 3 })).toEqual({ en: 'Tenses' })
    for (const value of [null, undefined, '', 'not json', '[]', '"x"']) expect(parseTitleTranslations(value)).toEqual({})
  })
})

describe('chapterInLanguage', () => {
  it('names the chapter in the picked language and says which language that is', () => {
    expect(chapterInLanguage(CHAPTER, 'vi')).toMatchObject({ title: 'Thì', titleLang: 'vi' })
  })

  it('keeps the printed title when the language has none', () => {
    expect(chapterInLanguage(CHAPTER, 'zh')).toBe(CHAPTER)
    expect(chapterInLanguage(CHAPTER, undefined)).toBe(CHAPTER)
    const korean = { ...CHAPTER, title: '시제', titleTranslations: {} }
    expect(chapterInLanguage(korean, 'vi')).toBe(korean)
  })
})

describe('withChapterTitlesIn', () => {
  const book = { chapters: [CHAPTER], translationLanguages: [{ languageId: 2, code: 'vi', name: 'Tiếng Việt', position: 1 }], extra: 1 }

  it('names every chapter in the language with that id', () => {
    expect(withChapterTitlesIn(book, 2)).toMatchObject({ extra: 1, chapters: [{ title: 'Thì' }] })
    expect(withChapterTitlesIn(book, 9).chapters).toEqual([CHAPTER])
    expect(withChapterTitlesIn(book, null).chapters).toEqual([CHAPTER])
  })
})

import { describe, expect, it } from 'vitest'

import { initialTranslationTexts } from './admin-chapter-initial-texts'
import type { AdminChapterStudioData } from './ebook-admin-models'

function studioWith(draftTranslationsJson: Record<string, Record<string, string>>): AdminChapterStudioData {
  return {
    book: null,
    chapter: null,
    draft: { draftTranslationsJson } as unknown as AdminChapterStudioData['draft'],
    publishedRevision: null,
    revisionDocuments: [],
    publishedTranslationsByLangId: {},
    translations: [{ languageId: 3, status: 'published' } as unknown as AdminChapterStudioData['translations'][number]],
    languages: [{ id: 3, code: 'vi' } as unknown as AdminChapterStudioData['languages'][number]],
  }
}

describe('initialTranslationTexts', () => {
  it('opens a draft keyed by language id under the language code, so one language has one tab', () => {
    const texts = initialTranslationTexts(studioWith({ '3': { 'block:b1': 'Xin chào' } }))
    expect(Object.keys(texts)).toEqual(['vi'])
    expect(JSON.parse(texts.vi ?? '{}')).toEqual({ 'block:b1': 'Xin chào' })
  })

  it('merges an id tab and a code tab of one language, keeping written text over empty values', () => {
    const texts = initialTranslationTexts(
      studioWith({ '3': { 'block:b1': 'Xin chào', 'block:b2': '' }, vi: { 'block:b1': '', 'block:b2': 'Tạm biệt', 'block:b3': 'Cảm ơn' } }),
    )
    expect(Object.keys(texts)).toEqual(['vi'])
    expect(JSON.parse(texts.vi ?? '{}')).toEqual({ 'block:b1': 'Xin chào', 'block:b2': 'Tạm biệt', 'block:b3': 'Cảm ơn' })
  })

  it('keeps a draft key that names no known language as it is', () => {
    const texts = initialTranslationTexts(studioWith({ '9': { 'block:b1': 'x' } }))
    expect(Object.keys(texts).sort()).toEqual(['9', 'vi'])
  })
})

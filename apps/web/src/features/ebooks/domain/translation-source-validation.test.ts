import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import { validateChapterDraft } from './chapter-validation'
import {
  findTranslationSourceGaps,
  studioLanguageContext,
  translationSourceRefusal,
  translationsByLanguageCode,
} from './translation-source-validation'

const SOURCE_KEY = 'translationSource:b3v-write:b3v-w1'

function translateDoc(version = 1): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [
      {
        pageId: 'b3v-p1',
        pageOrder: 1,
        pageLabel: '31',
        pageKind: 'writing',
        blocks: [
          {
            kind: 'exercise-write',
            blockId: 'b3v-write',
            exerciseVersion: version,
            payload: {
              prompt: '다음 글을 한국어로 쓰세요.',
              surface: 'translation',
              items: [{ itemId: 'b3v-w1', translationSource: { languageCode: 'vi' } }],
            },
          },
        ],
      },
    ],
  }
}

function validate(translations: Record<string, Record<string, string>>, extra: Partial<Parameters<typeof validateChapterDraft>[0]> = {}) {
  const translationTextsByKey: Record<string, string> = {}
  for (const [lang, map] of Object.entries(translations)) translationTextsByKey[lang] = JSON.stringify(map)
  return validateChapterDraft({
    documentText: JSON.stringify(translateDoc()),
    translationTextsByKey,
    expectedTemplateKey: 'korean-general/book-1',
    previousPublishedDoc: null,
    ...extra,
  })
}

describe('translation source validation', () => {
  it('reports a missing or blank source only in the source language', () => {
    const doc = translateDoc()
    expect(findTranslationSourceGaps(doc, { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } })).toEqual([])
    expect(findTranslationSourceGaps(doc, { en: { [SOURCE_KEY]: 'I am a student.' } })).toEqual([{ lang: 'vi', keys: [SOURCE_KEY] }])
    expect(findTranslationSourceGaps(doc, { vi: { [SOURCE_KEY]: '   ' } })).toEqual([{ lang: 'vi', keys: [SOURCE_KEY] }])
  })

  it('blocks publishing but not saving while the source passage is missing', () => {
    const result = validate({ en: { [SOURCE_KEY]: 'I am a student.' } })
    expect(result.issues).toContainEqual({ kind: 'translation_source_missing', lang: 'vi', keys: SOURCE_KEY })
    expect(result.canSave).toBe(true)
    expect(result.canPublish).toBe(false)
    expect(validate({ vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } }).canPublish).toBe(true)
  })

  it('asks for a new exerciseVersion when the published source passage changes', () => {
    const result = validate(
      { vi: { [SOURCE_KEY]: 'Tôi là giáo viên.' } },
      { previousPublishedDoc: translateDoc(), previousPublishedTranslations: { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } } },
    )
    expect(result.issues.map((issue) => issue.kind)).toContain('exercise_version_violation')
    expect(result.canPublish).toBe(false)
  })

  it('maps published translations from language ids to language codes', () => {
    expect(translationsByLanguageCode({ 3: { a: 'b' }, 9: { c: 'd' } }, [{ id: 3, code: 'vi' }, { id: 9, code: null }])).toEqual({
      vi: { a: 'b' },
      '9': { c: 'd' },
    })
  })
  it('blocks publishing when the source language is not a published translation language of the book', () => {
    const translations = { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } }
    const hidden = validate(translations, { visibleLanguageCodes: new Set(['en']) })
    expect(hidden.issues).toContainEqual({ kind: 'translation_source_language_hidden', lang: 'vi' })
    expect(hidden.canSave).toBe(true)
    expect(hidden.canPublish).toBe(false)
    expect(validate(translations, { visibleLanguageCodes: new Set(['vi', 'en']) }).canPublish).toBe(true)
  })

  it('reads a draft keyed by language id as the language code', () => {
    const result = validate({ '3': { [SOURCE_KEY]: 'Tôi là sinh viên.' } }, { languageCodeByKey: { '3': 'vi' } })
    expect(result.issues.filter((issue) => issue.kind === 'translation_source_missing')).toEqual([])
  })

  it('warns when a source passage sits in a language other than its source language', () => {
    const result = validate({ vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' }, en: { [SOURCE_KEY]: 'I am a student.' } })
    expect(result.warnings).toContainEqual({ kind: 'translation_key_unexpected', lang: 'en', keys: SOURCE_KEY, count: 1 })
    expect(result.canPublish).toBe(true)
  })

  it('reports a source key whose item is gone once, through the coverage check', () => {
    const stale = 'translationSource:b3v-write:gone'
    const result = validate({ vi: { [SOURCE_KEY]: 'Tôi là sinh viên.', [stale]: 'Cũ.' } })
    expect(result.warnings.filter((warning) => warning.kind === 'translation_key_unexpected')).toEqual([
      { kind: 'translation_key_unexpected', lang: 'vi', keys: stale, count: 1 },
    ])
  })

  it('keeps the written passage when an id tab and a code tab name the same language', () => {
    const result = validate({ '3': { [SOURCE_KEY]: 'Tôi là sinh viên.' }, vi: { [SOURCE_KEY]: '' } }, { languageCodeByKey: { '3': 'vi' } })
    expect(result.issues.filter((issue) => issue.kind === 'translation_source_missing')).toEqual([])
  })

  it('does not treat an unknown published translation map as a changed passage', () => {
    const result = validate({ vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } }, { previousPublishedDoc: translateDoc() })
    expect(result.issues.map((issue) => issue.kind)).not.toContain('exercise_version_violation')
  })

  it('recognises the server refusals about a translation source', () => {
    expect(translationSourceRefusal({ code: '23514', hint: 'translation_source_language', message: 'x' })).toBe('translation_source_language')
    expect(translationSourceRefusal({ code: '23514', hint: 'translation_source_missing' })).toBe('translation_source_missing')
    expect(translationSourceRefusal({ code: '23514', hint: null })).toBeNull()
    expect(translationSourceRefusal({ code: '22023', hint: 'translation_source_language' })).toBeNull()
    expect(translationSourceRefusal(new Error('network'))).toBeNull()
    expect(translationSourceRefusal(null)).toBeNull()
  })

  it('derives the visible language codes and id aliases from the studio rows', () => {
    const context = studioLanguageContext({
      translations: [
        { languageId: 3, status: 'published' },
        { languageId: 4, status: 'draft' },
      ],
      languages: [
        { id: 3, code: 'vi' },
        { id: 4, code: 'en' },
      ],
    })
    expect([...context.visibleLanguageCodes]).toEqual(['vi'])
    expect(context.languageCodeByKey).toEqual({ '3': 'vi', '4': 'en' })
  })
})

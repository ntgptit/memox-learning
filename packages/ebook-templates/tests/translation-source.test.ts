import { describe, expect, it } from 'vitest'

import {
  checkTranslationKeyCoverage,
  diffExerciseSemantics,
  ebookChapterDocumentSchema,
  extractSourceTranslationKeys,
  extractTranslationKeys,
  findUnexpectedLocalizedText,
  isExerciseBlock,
  migrateEbookDocument,
  parseTranslationKey,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

type WriteBlock = Extract<EbookBlock, { kind: 'exercise-write' }>

function translateBlock(version = 1): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId: 'b3t-write',
    exerciseVersion: version,
    fallbackText: '다음 글을 한국어로 쓰세요.',
    payload: {
      prompt: '다음 글을 한국어로 쓰세요.',
      surface: 'translation',
      items: [
        { itemId: 'b3t-w1', translationSource: { languageCode: 'vi' }, sampleAnswer: '저는 학생입니다.' },
        { itemId: 'b3t-w2' },
      ],
    },
  }
}

function chapterWith(blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-3',
    chapterAccent: 'primary',
    pages: [{ pageId: 'b3t-p1', pageOrder: 1, pageLabel: '31', side: 'right', pageKind: 'writing', blocks }],
  }
}

const SOURCE_KEY = 'translationSource:b3t-write:b3t-w1'

describe('exercise-write translationSource', () => {
  it('parses an item that names its source language and rejects free text in the field', () => {
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([translateBlock()])).success).toBe(true)
    const withText = translateBlock()
    const item = withText.payload.items[0] as unknown as Record<string, unknown>
    item.translationSource = { languageCode: 'vi', text: 'Tôi là sinh viên.' }
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([withText])).success).toBe(false)
    item.translationSource = { languageCode: 'Tiếng Việt' }
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([withText])).success).toBe(false)
  })

  it('only accepts translationSource on a block whose surface is translation', () => {
    const notebook = translateBlock()
    notebook.payload.surface = 'notebook'
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([notebook])).success).toBe(false)
    const emptyTranslation = translateBlock()
    emptyTranslation.payload.items = [{ itemId: 'b3t-w2' }]
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([emptyTranslation])).success).toBe(false)
  })

  it('refuses colons in the ids that build the composite source key', () => {
    const colonBlock = translateBlock()
    colonBlock.blockId = 'b3t:write'
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([colonBlock])).success).toBe(false)
    const colonItem = translateBlock()
    colonItem.payload.items[0] = { itemId: 'b3t:w1', translationSource: { languageCode: 'vi' } }
    expect(ebookChapterDocumentSchema.safeParse(chapterWith([colonItem])).success).toBe(false)
  })

  it('keeps the document free of localized text', () => {
    expect(findUnexpectedLocalizedText(chapterWith([translateBlock()]))).toEqual([])
  })

  it('builds and parses the composite translationSource key', () => {
    expect(translationKey.translationSource('b3t-write', 'b3t-w1')).toBe(SOURCE_KEY)
    expect(parseTranslationKey(SOURCE_KEY)).toEqual({ scope: 'translationSource', id: 'b3t-write:b3t-w1' })
  })

  it('lists the key only for items that declare a source and reports its language', () => {
    const doc = chapterWith([translateBlock()])
    expect(extractTranslationKeys(doc)).toContain(SOURCE_KEY)
    expect(extractTranslationKeys(doc)).not.toContain('translationSource:b3t-write:b3t-w2')
    expect(extractSourceTranslationKeys(doc)).toEqual([{ key: SOURCE_KEY, languageCode: 'vi' }])
  })

  it('accepts the key in coverage instead of flagging it malformed or unexpected', () => {
    const coverage = checkTranslationKeyCoverage(chapterWith([translateBlock()]), { [SOURCE_KEY]: 'Tôi là sinh viên.' })
    expect(coverage.malformed).toEqual([])
    expect(coverage.unexpected).toEqual([])
  })

  it('requires a new exerciseVersion when the source text changes between revisions', () => {
    const prev = chapterWith([translateBlock(1)])
    const next = chapterWith([translateBlock(1)])
    const before = { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } }
    const after = { vi: { [SOURCE_KEY]: 'Tôi là giáo viên.' } }
    expect(diffExerciseSemantics(prev, next, { previous: before, next: before })).toEqual([])
    expect(diffExerciseSemantics(prev, next, { previous: before, next: after })).toEqual([
      { blockId: 'b3t-write', itemId: 'b3t-w1', previousVersion: 1, nextVersion: 1, reason: 'options_changed' },
    ])
    expect(diffExerciseSemantics(prev, chapterWith([translateBlock(2)]), { previous: before, next: after })).toEqual([])
  })

  it('does not ask for a bump when only surrounding whitespace of the source changes', () => {
    const doc = chapterWith([translateBlock(1)])
    expect(
      diffExerciseSemantics(doc, doc, {
        previous: { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } },
        next: { vi: { [SOURCE_KEY]: '  Tôi là sinh viên. \n' } },
      }),
    ).toEqual([])
  })

  it('compares only the source language when either side has no translations to compare', () => {
    const doc = chapterWith([translateBlock(1)])
    const known = { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' } }
    expect(diffExerciseSemantics(doc, doc, { next: known })).toEqual([])
    expect(diffExerciseSemantics(doc, doc, { previous: known })).toEqual([])
    const english = translateBlock(1)
    english.payload.items[0] = { itemId: 'b3t-w1', translationSource: { languageCode: 'en' } }
    expect(diffExerciseSemantics(doc, chapterWith([english]), { next: known })).toEqual([
      { blockId: 'b3t-write', itemId: 'b3t-w1', previousVersion: 1, nextVersion: 1, reason: 'options_changed' },
    ])
  })

  it('asks for a bump when the source language changes even with the same text', () => {
    const english = translateBlock(1)
    english.payload.items[0] = { itemId: 'b3t-w1', translationSource: { languageCode: 'en' } }
    const text = 'Tôi là sinh viên.'
    expect(
      diffExerciseSemantics(chapterWith([translateBlock(1)]), chapterWith([english]), {
        previous: { vi: { [SOURCE_KEY]: text } },
        next: { en: { [SOURCE_KEY]: text } },
      }),
    ).toEqual([{ blockId: 'b3t-write', itemId: 'b3t-w1', previousVersion: 1, nextVersion: 1, reason: 'options_changed' }])
  })

  it('ignores translations of other languages when diffing the source text', () => {
    const prev = chapterWith([translateBlock(1)])
    const next = chapterWith([translateBlock(1)])
    expect(
      diffExerciseSemantics(prev, next, {
        previous: { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' }, en: { [SOURCE_KEY]: 'I am a student.' } },
        next: { vi: { [SOURCE_KEY]: 'Tôi là sinh viên.' }, en: { [SOURCE_KEY]: 'I am a learner.' } },
      }),
    ).toEqual([])
  })

  it('flags adding or removing the source on an item without a version bump', () => {
    const plain = translateBlock(1)
    plain.payload.items[0] = { itemId: 'b3t-w1', sampleAnswer: '저는 학생입니다.' }
    expect(diffExerciseSemantics(chapterWith([plain]), chapterWith([translateBlock(1)]))).toEqual([
      { blockId: 'b3t-write', itemId: 'b3t-w1', previousVersion: 1, nextVersion: 1, reason: 'options_changed' },
    ])
  })

  it('relies on a closed surface value so an app that does not know it shows a placeholder, not an ungraded write area', () => {
    const unknown = translateBlock() as unknown as { payload: Record<string, unknown> }
    unknown.payload.surface = 'surface-from-a-newer-app'
    const migrated = migrateEbookDocument(chapterWith([unknown as unknown as EbookBlock]), { tolerateUnknownBlocks: true })
    expect(migrated.ok).toBe(true)
    if (!migrated.ok) return
    expect(migrated.replacedBlocks).toHaveLength(1)
    expect(migrated.document.pages[0]!.blocks.some(isExerciseBlock)).toBe(false)
  })
})

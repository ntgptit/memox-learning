import { describe, expect, it } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK456_SCHEMA_B_PAGE, BOOK456_SCHEMA_B_TRANSLATIONS_VI } from '../fixtures/korean-general-book456-schema-b.ts'
import {
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  findReplayReferenceIssues,
  findUnexpectedLocalizedText,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

const DOCUMENT: EbookChapterDocument = {
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  templateKey: 'korean-general/book-3',
  pages: [BOOK456_SCHEMA_B_PAGE],
}

describe('Book 4–6 schema part B lab fixture', () => {
  it('is a valid chapter with every chart type, markers, cue chips and a resolved replay', () => {
    expect(ebookChapterDocumentSchema.safeParse(DOCUMENT).success).toBe(true)
    expect(findReplayReferenceIssues(DOCUMENT)).toEqual([])
    const blocks = BOOK456_SCHEMA_B_PAGE.blocks
    const chartTypes = blocks.flatMap((block) => (block.kind === 'chart' ? [block.payload.chartType] : []))
    expect(new Set(chartTypes)).toEqual(new Set(['bar', 'bar-horizontal', 'line', 'pie', 'bar-line']))
  })

  it('keeps Korean source surfaces free of Vietnamese and only uses known translation keys', () => {
    expect(findUnexpectedLocalizedText(DOCUMENT)).toEqual([])
    const keys = new Set(extractTranslationKeys(DOCUMENT))
    expect(Object.keys(BOOK456_SCHEMA_B_TRANSLATIONS_VI).filter((key) => !keys.has(key))).toEqual([])
  })
})

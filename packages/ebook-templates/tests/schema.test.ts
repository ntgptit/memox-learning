import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  clearCustomBlockValidators,
  ebookAudioCueSchema,
  ebookChapterDocumentSchema,
  ebookSheetProfileSchema,
  extractMediaAssetIds,
  extractTranslationKeys,
  findUnexpectedLocalizedText,
  migrateEbookDocument,
  parseTranslationKey,
  registerCustomBlockValidator,
  translationKey,
  validateAudioCueDuration,
  validateCustomBlockPayload,
  validateSheetProfileAgainstPage,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

describe('@memox/ebook-templates ./schema (WBS-EBK-FND-02)', () => {
  afterEach(() => {
    clearCustomBlockValidators()
  })

  it('validates a complete chapter document with empty, Korean, and Roman page labels', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(SAMPLE_CHAPTER_DOC)
    expect(parsed.success).toBe(true)

    const roman = structuredClone(SAMPLE_CHAPTER_DOC)
    roman.pages[0]!.pageLabel = 'iv'
    roman.pages[1]!.pageLabel = '14–15'
    expect(ebookChapterDocumentSchema.safeParse(roman).success).toBe(true)
  })

  it('rejects duplicate scoped IDs (pageId, blockId, itemId, optionId, lineId, vocabId, cueId) across a chapter', () => {
    const dupBlock = structuredClone(SAMPLE_CHAPTER_DOC)
    dupBlock.pages[1]!.blocks[0]!.blockId = dupBlock.pages[0]!.blocks[0]!.blockId
    const res = ebookChapterDocumentSchema.safeParse(dupBlock)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues.some((i) => i.message.includes('Duplicate blockId'))).toBe(true)
    }

    const dupCue = structuredClone(SAMPLE_CHAPTER_DOC)
    const vocabBlock = dupCue.pages[0]!.blocks[1]
    if (vocabBlock?.kind === 'vocab-grid') {
      vocabBlock.payload.entries[1]!.audioCue!.cueId = vocabBlock.payload.entries[0]!.audioCue!.cueId
    }
    const cueRes = ebookChapterDocumentSchema.safeParse(dupCue)
    expect(cueRes.success).toBe(false)
    if (!cueRes.success) {
      expect(cueRes.error.issues.some((i) => i.message.includes('Duplicate cueId'))).toBe(true)
    }
  })

  it('enforces EbookAudioCue whole-track vs bounded clip rules and duration check', () => {
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c1', assetId: 'a1' }).success).toBe(true)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c2', assetId: 'a1', startMs: 0, endMs: 1200 }).success).toBe(true)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c3', assetId: 'a1', startMs: 100 }).success).toBe(false)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c4', assetId: 'a1', endMs: 500 }).success).toBe(false)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c5', assetId: 'a1', startMs: 500, endMs: 500 }).success).toBe(false)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c6', assetId: 'a1', startMs: 800, endMs: 500 }).success).toBe(false)

    expect(validateAudioCueDuration({ cueId: 'c1', assetId: 'a1' }, 5000)).toBe(true)
    expect(validateAudioCueDuration({ cueId: 'c2', assetId: 'a1', startMs: 0, endMs: 5000 }, 5000)).toBe(true)
    expect(validateAudioCueDuration({ cueId: 'c2', assetId: 'a1', startMs: 0, endMs: 5001 }, 5000)).toBe(false)
  })

  it('validates custom blocks via on-demand pure validator registry and requires fallbackText', () => {
    const missingFallback = structuredClone(SAMPLE_CHAPTER_DOC)
    const customBlock = missingFallback.pages[1]!.blocks.find((b) => b.kind === 'custom')
    if (customBlock?.kind === 'custom') customBlock.payload.fallbackText = '   '
    expect(ebookChapterDocumentSchema.safeParse(missingFallback).success).toBe(false)

    expect(validateCustomBlockPayload('demo/sample-1:stroke-guide', 1, { glyph: 'ㄱ', strokes: 1 })).toEqual({ status: 'unregistered' })

    registerCustomBlockValidator({
      customTypeId: 'demo/sample-1:stroke-guide',
      payloadVersion: 1,
      schema: z.object({ glyph: z.string().min(1), strokes: z.number().int().min(1) }),
    })

    expect(validateCustomBlockPayload('demo/sample-1:stroke-guide', 1, { glyph: 'ㄱ', strokes: 1 })).toEqual({
      status: 'valid',
      data: { glyph: 'ㄱ', strokes: 1 },
    })
    const invalid = validateCustomBlockPayload('demo/sample-1:stroke-guide', 1, { glyph: '', strokes: 0 })
    expect(invalid.status).toBe('invalid')
  })

  it('extracts sorted unique media asset IDs and scoped translation keys', () => {
    expect(extractMediaAssetIds(SAMPLE_CHAPTER_DOC)).toEqual([
      'asset-audio-dial',
      'asset-audio-ex1',
      'asset-audio-vocab',
      'asset-img-classroom',
      'asset-img-mina',
    ])

    const keys = extractTranslationKeys(SAMPLE_CHAPTER_DOC)
    expect(keys).toContain(translationKey.block('b-head-1'))
    expect(keys).toContain(translationKey.vocab('v-hello'))
    expect(keys).toContain(translationKey.line('l-1'))
    expect(keys).toContain(translationKey.item('ex-fill-1'))
    expect(parseTranslationKey('vocab:v-hello')).toEqual({ scope: 'vocab', id: 'v-hello' })
    expect(parseTranslationKey('badkey')).toBeNull()
  })

  it('handles pure schema migration and signals unsupported future schemaVersion without crashing', () => {
    const ok = migrateEbookDocument(SAMPLE_CHAPTER_DOC)
    expect(ok.ok).toBe(true)

    const future = migrateEbookDocument({ ...SAMPLE_CHAPTER_DOC, schemaVersion: 99 })
    expect(future).toEqual({ ok: false, reason: 'unsupported_future_version', schemaVersion: 99 })

    const invalid = migrateEbookDocument({ schemaVersion: 1, templateKey: 'BAD KEY', pages: [] })
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.reason).toBe('invalid_document')
  })

  it('validates Level 1 sheetLayoutProfile stub against page blocks/items and falls back cleanly on mismatch', () => {
    const page = SAMPLE_CHAPTER_DOC.pages[1]!
    const profile = ebookSheetProfileSchema.parse({
      templateKey: 'demo/sample-1',
      revisionId: 'rev-1',
      pageId: page.pageId,
      rendererVersion: 1,
      unit: 'pt',
      widthPt: 595,
      heightPt: 842,
      revisionHash: 'sha256:abc',
      elements: [
        { blockId: 'b-dial-1', xPt: 40, yPt: 60, widthPt: 515, heightPt: 180, zIndex: 1 },
        { blockId: 'b-fill-1', itemId: 'ex-fill-1', xPt: 40, yPt: 260, widthPt: 515, heightPt: 90, zIndex: 1 },
      ],
    })

    expect(validateSheetProfileAgainstPage(profile, page, 'rev-1')).toEqual({ compatible: true })
    expect(validateSheetProfileAgainstPage(null, page, 'rev-1')).toEqual({ compatible: false, reason: 'missing_profile' })
    expect(validateSheetProfileAgainstPage(profile, page, 'rev-2')).toMatchObject({ compatible: false, reason: 'revision_mismatch' })
    expect(
      validateSheetProfileAgainstPage(
        { ...profile, elements: [{ blockId: 'b-fill-1', itemId: 'missing-item', xPt: 0, yPt: 0, widthPt: 100, heightPt: 20, zIndex: 0 }] },
        page,
        'rev-1',
      ),
    ).toMatchObject({ compatible: false, reason: 'unknown_item' })
  })

  it('supports logical trackKey on EbookAudioCue and requires either trackKey or assetId', () => {
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c-track', trackKey: 'track-09', label: 'Track 09' }).success).toBe(true)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c-track-null', trackKey: 'track-09', assetId: null }).success).toBe(true)
    expect(
      ebookAudioCueSchema.safeParse({ cueId: 'c-both', trackKey: 'track-09', assetId: 'a1', startMs: 0, endMs: 1200 }).success,
    ).toBe(true)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c-neither' }).success).toBe(false)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c-null-only', assetId: null }).success).toBe(false)
    expect(ebookAudioCueSchema.safeParse({ cueId: 'c-blank', trackKey: '   ' }).success).toBe(false)
  })

  it('supports chapterAccent and extended scoped translationKey helpers', () => {
    const withAccent = { ...structuredClone(SAMPLE_CHAPTER_DOC), chapterAccent: 'secondary' as const }
    expect(ebookChapterDocumentSchema.safeParse(withAccent).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse({ ...structuredClone(SAMPLE_CHAPTER_DOC), chapterAccent: 'invalid' }).success).toBe(false)

    expect(translationKey.prompt('b-1')).toBe('prompt:b-1')
    expect(translationKey.explain('b-1')).toBe('explain:b-1')
    expect(translationKey.itemPrompt('b-1', 'i-1')).toBe('itemPrompt:b-1:i-1')
    expect(translationKey.caption('b-1')).toBe('caption:b-1')
    expect(translationKey.alt('b-1')).toBe('alt:b-1')
    expect(translationKey.customField('b-1', 'title')).toBe('custom:b-1:title')

    expect(parseTranslationKey('prompt:b-1')).toEqual({ scope: 'prompt', id: 'b-1' })
    expect(parseTranslationKey('explain:b-1')).toEqual({ scope: 'explain', id: 'b-1' })
    expect(parseTranslationKey('itemPrompt:b-1:i-1')).toEqual({ scope: 'itemPrompt', id: 'b-1:i-1' })
    expect(parseTranslationKey('caption:b-1')).toEqual({ scope: 'caption', id: 'b-1' })
    expect(parseTranslationKey('alt:b-1')).toEqual({ scope: 'alt', id: 'b-1' })
    expect(parseTranslationKey('custom:b-1:title')).toEqual({ scope: 'custom', id: 'b-1:title' })

    const longBlockId = 'b'.repeat(80)
    const longItemId = 'i'.repeat(80)
    expect(parseTranslationKey(`itemPrompt:${longBlockId}:${longItemId}`)).toEqual({
      scope: 'itemPrompt',
      id: `${longBlockId}:${longItemId}`,
    })
    expect(parseTranslationKey(`custom:${longBlockId}:${longItemId}`)).toEqual({
      scope: 'custom',
      id: `${longBlockId}:${longItemId}`,
    })
    expect(parseTranslationKey('itemPrompt:b-1')).toBeNull()
    expect(parseTranslationKey('custom:b-1')).toBeNull()
    expect(parseTranslationKey('itemPrompt:b-1:')).toBeNull()
    expect(parseTranslationKey('custom::title')).toBeNull()
    expect(parseTranslationKey(`custom:${'b'.repeat(121)}:title`)).toBeNull()
  })

  it('validates v1 textbook block extensions and all 4 new core block kinds', () => {
    const v1Doc = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p-v1-1',
          pageOrder: 1,
          pageLabel: '35',
          side: 'left',
          pageKind: 'vocab-practice',
          blocks: [
            {
              blockId: 'b-vocab-flags',
              kind: 'vocab-grid',
              payload: {
                entries: [
                  { vocabId: 'v-kr', term: '한국', flagCode: 'KR', assetId: 'asset-flag-kr' },
                  { vocabId: 'v-vn', term: '베트남', flagCode: 'VN' },
                ],
              },
            },
            {
              blockId: 'b-tip-1',
              kind: 'page-note',
              payload: { tone: 'tip', title: 'TIPS' },
            },
            {
              blockId: 'b-gram-1',
              kind: 'grammar-box',
              payload: {
                title: 'N 이에요/예요',
                pattern: 'N + 이에요 / 예요',
                examples: [{ lineId: 'g-l1', text: '저는 학생이에요.' }],
              },
            },
            {
              blockId: 'b-read-1',
              kind: 'reading-passage',
              payload: {
                paragraphs: [
                  { lineId: 'rp-1', speaker: '민수', avatarAssetId: 'asset-avatar-minsu', text: '안녕하세요? 저는 민수예요.' },
                ],
              },
            },
            {
              blockId: 'b-fill-multi',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'c-track-09', trackKey: 'track-09', label: 'Track 09' },
                items: [
                  {
                    itemId: 'f-turn-1',
                    speaker: '가',
                    flagCode: 'KR',
                    segments: [
                      { kind: 'text', text: '안녕하세요? 저는 ' },
                      { kind: 'blank', blankId: 'f-turn-1a', acceptedAnswers: ['민수'] },
                      { kind: 'text', text: '예요. ' },
                      { kind: 'blank', blankId: 'f-turn-1b', acceptedAnswers: ['한국'] },
                      { kind: 'text', text: ' 사람이에요.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-match-flags',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'c-match-t', trackKey: 'track-05' },
                leftItems: [
                  { itemId: 'm-l1', label: '한국', flagCode: 'KR' },
                  { itemId: 'm-l2', label: '베트남', flagCode: 'VN' },
                ],
                rightOptions: [
                  { optionId: 'm-r1', label: '한국 사람', flagCode: 'KR' },
                  { optionId: 'm-r2', label: '베트남 사람', flagCode: 'VN' },
                ],
                pairs: [
                  { itemId: 'm-l1', optionId: 'm-r1' },
                  { itemId: 'm-l2', optionId: 'm-r2' },
                ],
              },
            },
            {
              blockId: 'b-choice-flags',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'c-choice-t', trackKey: 'track-06' },
                items: [
                  {
                    itemId: 'ch-1',
                    options: [
                      { optionId: 'ch-o1', label: '한국', flagCode: 'KR' },
                      { optionId: 'ch-o2', label: '미국', flagCode: 'US' },
                    ],
                    correctOptionIds: ['ch-o1'],
                  },
                ],
              },
            },
            {
              blockId: 'b-write-nb',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'w-1', minChars: 10 }],
              },
            },
            {
              blockId: 'b-table-1',
              kind: 'exercise-table',
              exerciseVersion: 1,
              payload: {
                audioCue: { cueId: 'c-tbl-1', trackKey: 'track-10' },
                headers: ['이름', '국적', '직업'],
                rows: [
                  {
                    rowId: 'r-1',
                    cells: [
                      { kind: 'static', text: '민수' },
                      { kind: 'input', itemId: 'tbl-nat-1', acceptedAnswers: ['한국'] },
                      { kind: 'input', itemId: 'tbl-job-1' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-speak-1',
              kind: 'speaking-drill',
              payload: {
                modelLabel: '보기',
                modelAssetId: 'asset-speak-model',
                variant: 'memo-card',
                modelLines: [
                  { lineId: 'sp-l1', speaker: '가', text: '어느 나라 사람이에요?' },
                  { lineId: 'sp-l2', speaker: '나', text: '한국 사람이에요.' },
                ],
                cuePairs: [
                  {
                    itemId: 'sp-c1',
                    chips: ['마이클', '미국'],
                    struckChips: ['학생'],
                    flagCode: 'US',
                    assetId: 'asset-cue-1',
                    sampleAnswer: '저는 마이클이에요. 미국 사람이에요.',
                  },
                ],
              },
            },
            {
              blockId: 'b-card-1',
              kind: 'artifact-card',
              payload: {
                variant: 'id-card',
                title: '학생증',
                avatarAssetId: 'asset-id-photo',
                fields: [
                  { fieldId: 'cf-1', label: '이름', value: '김민수' },
                  { fieldId: 'cf-2', label: '국적', value: '한국' },
                ],
                lines: [{ lineId: 'ac-l1', text: '한국대학교' }],
              },
            },
            {
              blockId: 'b-gallery-1',
              kind: 'illustration-gallery',
              payload: {
                columns: 3,
                items: [
                  { itemId: 'gal-1', assetId: 'asset-culture-1', alt: '인사 1', caption: '고개 숙여 인사' },
                  { itemId: 'gal-2', assetId: 'asset-culture-2', alt: '인사 2' },
                  { itemId: 'gal-3', assetId: 'asset-culture-3', alt: '인사 3' },
                ],
              },
            },
          ],
        },
      ],
    }

    const parsed = ebookChapterDocumentSchema.safeParse(v1Doc)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return

    const assets = extractMediaAssetIds(parsed.data)
    expect(assets).toEqual([
      'asset-avatar-minsu',
      'asset-cue-1',
      'asset-culture-1',
      'asset-culture-2',
      'asset-culture-3',
      'asset-flag-kr',
      'asset-id-photo',
      'asset-speak-model',
    ])

    const keys = extractTranslationKeys(parsed.data)
    expect(keys).toContain(translationKey.item('tbl-nat-1'))
    expect(keys).toContain(translationKey.item('f-turn-1a'))
    expect(keys).toContain(translationKey.line('sp-l1'))
    expect(keys).toContain(translationKey.item('sp-c1'))
    expect(keys).toContain(translationKey.line('ac-l1'))
    expect(keys).toContain(translationKey.item('gal-1'))

    const badMultiFill = structuredClone(v1Doc)
    const fillBlock = badMultiFill.pages[0]!.blocks.find((b) => b.blockId === 'b-fill-multi')
    if (fillBlock && 'items' in fillBlock.payload && Array.isArray(fillBlock.payload.items)) {
      ;(fillBlock.payload.items[0] as Record<string, unknown>).segments = [{ kind: 'text', text: 'no blanks' }]
    }
    expect(ebookChapterDocumentSchema.safeParse(badMultiFill).success).toBe(false)

    const dupBlankFill = structuredClone(v1Doc)
    const dupFillBlock = dupBlankFill.pages[0]!.blocks.find((b) => b.blockId === 'b-fill-multi')
    if (dupFillBlock && 'items' in dupFillBlock.payload && Array.isArray(dupFillBlock.payload.items)) {
      ;(dupFillBlock.payload.items[0] as Record<string, unknown>).segments = [
        { kind: 'blank', blankId: 'dup-b', acceptedAnswers: ['민수'] },
        { kind: 'blank', blankId: 'dup-b', acceptedAnswers: ['한국'] },
      ]
    }
    expect(ebookChapterDocumentSchema.safeParse(dupBlankFill).success).toBe(false)

    const missingSingleFill = structuredClone(v1Doc)
    const singleFillBlock = missingSingleFill.pages[0]!.blocks.find((b) => b.blockId === 'b-fill-multi')
    if (singleFillBlock && 'items' in singleFillBlock.payload && Array.isArray(singleFillBlock.payload.items)) {
      singleFillBlock.payload.items = [{ itemId: 'f-missing-fields' }] as typeof singleFillBlock.payload.items
    }
    expect(ebookChapterDocumentSchema.safeParse(missingSingleFill).success).toBe(false)

    const dupTableItem = structuredClone(v1Doc)
    const tblBlock = dupTableItem.pages[0]!.blocks.find((b) => b.blockId === 'b-table-1')
    if (tblBlock && 'rows' in tblBlock.payload && Array.isArray(tblBlock.payload.rows)) {
      tblBlock.payload.rows[0]!.cells[2] = { kind: 'input', itemId: 'tbl-nat-1' }
    }
    expect(ebookChapterDocumentSchema.safeParse(dupTableItem).success).toBe(false)

    const blankMatchesItemId = structuredClone(v1Doc)
    const sameIdFill = blankMatchesItemId.pages[0]!.blocks.find((b) => b.blockId === 'b-fill-multi')
    if (sameIdFill && 'items' in sameIdFill.payload && Array.isArray(sameIdFill.payload.items)) {
      ;(sameIdFill.payload.items[0] as Record<string, unknown>).segments = [
        { kind: 'blank', blankId: 'f-turn-1', acceptedAnswers: ['민수'] },
        { kind: 'blank', blankId: 'f-turn-1b', acceptedAnswers: ['한국'] },
      ]
    }
    const sameIdRes = ebookChapterDocumentSchema.safeParse(blankMatchesItemId)
    expect(sameIdRes.success).toBe(false)
    if (!sameIdRes.success) {
      expect(sameIdRes.error.issues.some((i) => i.message.includes('Duplicate itemId'))).toBe(true)
    }

    const dupRowId = structuredClone(v1Doc)
    const dupRowTbl = dupRowId.pages[0]!.blocks.find((b) => b.blockId === 'b-table-1')
    if (dupRowTbl && 'rows' in dupRowTbl.payload && Array.isArray(dupRowTbl.payload.rows)) {
      dupRowTbl.payload.rows.push({
        rowId: 'r-1',
        cells: [{ kind: 'static', text: '지민' }],
      })
    }
    const dupRowRes = ebookChapterDocumentSchema.safeParse(dupRowId)
    expect(dupRowRes.success).toBe(false)
    if (!dupRowRes.success) {
      expect(dupRowRes.error.issues.some((i) => i.message.includes('Duplicate rowId'))).toBe(true)
    }

    const dupFieldId = structuredClone(v1Doc)
    const dupFieldCard = dupFieldId.pages[0]!.blocks.find((b) => b.blockId === 'b-card-1')
    if (dupFieldCard && 'fields' in dupFieldCard.payload && Array.isArray(dupFieldCard.payload.fields)) {
      dupFieldCard.payload.fields[1]!.fieldId = 'cf-1'
    }
    const dupFieldRes = ebookChapterDocumentSchema.safeParse(dupFieldId)
    expect(dupFieldRes.success).toBe(false)
    if (!dupFieldRes.success) {
      expect(dupFieldRes.error.issues.some((i) => i.message.includes('Duplicate fieldId'))).toBe(true)
    }
  })

  it('detects unexpected Vietnamese localized text inside document_json via findUnexpectedLocalizedText (NFC and NFD)', () => {
    expect(findUnexpectedLocalizedText(SAMPLE_CHAPTER_DOC)).toEqual([])

    const leaked = structuredClone(SAMPLE_CHAPTER_DOC)
    const head = leaked.pages[0]!.blocks[0]
    if (head?.kind === 'section-heading') {
      head.payload.subtitle = 'Giới thiệu bản thân'
    }
    const custom = leaked.pages[1]!.blocks.find((b) => b.kind === 'custom')
    if (custom?.kind === 'custom') {
      custom.payload.fallbackText = 'Quy tắc phát âm nối âm'
    }

    const issues = findUnexpectedLocalizedText(leaked)
    expect(issues).toEqual([
      {
        path: 'pages[0].blocks[0].payload.subtitle',
        text: 'Giới thiệu bản thân',
        reason: 'vietnamese_diacritics',
      },
      {
        path: 'pages[1].blocks[6].payload.fallbackText',
        text: 'Quy tắc phát âm nối âm',
        reason: 'vietnamese_diacritics',
      },
    ])

    const nfdLeaked = structuredClone(SAMPLE_CHAPTER_DOC)
    const nfdText = 'tiếng Việt'.normalize('NFD')
    const nfdHead = nfdLeaked.pages[0]!.blocks[0]
    if (nfdHead?.kind === 'section-heading') {
      nfdHead.payload.subtitle = nfdText
    }
    expect(findUnexpectedLocalizedText(nfdLeaked)).toEqual([
      {
        path: 'pages[0].blocks[0].payload.subtitle',
        text: nfdText,
        reason: 'vietnamese_diacritics',
      },
    ])
  })

  it('validates exercise-fill layout="dialogue" and speaking-drill cuePairs[].sampleLines and checks language purity on sampleLines', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-v1-final',
          pageOrder: 1,
          pageLabel: '41',
          pageKind: 'practice-page',
          blocks: [
            {
              blockId: 'b-fill-dlg',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                layout: 'dialogue',
                items: [
                  {
                    itemId: 'dlg-1',
                    speaker: '가',
                    segments: [
                      { kind: 'text', text: '어느 나라 ' },
                      { kind: 'blank', blankId: 'dlg-1a', acceptedAnswers: ['사람'] },
                      { kind: 'text', text: '이에요?' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-speak-lines',
              kind: 'speaking-drill',
              payload: {
                modelLines: [{ lineId: 'sl-m1', speaker: '가', text: '이름이 뭐예요?' }],
                cuePairs: [
                  {
                    itemId: 'sl-c1',
                    chips: ['민수', '한국'],
                    sampleLines: [
                      { speaker: '가', text: '어느 나라 사람이에요?' },
                      { speaker: '나', text: '한국 사람이에요.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    expect(findUnexpectedLocalizedText(doc)).toEqual([])

    const badLayout = structuredClone(doc)
    const fillBlock = badLayout.pages[0]!.blocks[0]
    if (fillBlock?.kind === 'exercise-fill') {
      ;(fillBlock.payload as Record<string, unknown>).layout = 'cards'
    }
    expect(ebookChapterDocumentSchema.safeParse(badLayout).success).toBe(false)

    const leakedSampleLines = structuredClone(doc)
    const drillBlock = leakedSampleLines.pages[0]!.blocks[1]
    if (drillBlock?.kind === 'speaking-drill' && drillBlock.payload.cuePairs?.[0]?.sampleLines) {
      drillBlock.payload.cuePairs[0].sampleLines[0]!.speaker = 'Người hỏi'
      drillBlock.payload.cuePairs[0].sampleLines[1]!.text = 'Tôi là người Hàn Quốc.'
    }
    expect(findUnexpectedLocalizedText(leakedSampleLines)).toEqual([
      {
        path: 'pages[0].blocks[1].payload.cuePairs[0].sampleLines[0].speaker',
        text: 'Người hỏi',
        reason: 'vietnamese_diacritics',
      },
      {
        path: 'pages[0].blocks[1].payload.cuePairs[0].sampleLines[1].text',
        text: 'Tôi là người Hàn Quốc.',
        reason: 'vietnamese_diacritics',
      },
    ])
  })

  it('validates exercise-fill blank.size (K2) and cue-table headerColumns (K5)', () => {
    const validDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-k2-k5',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-k5-tbl',
              kind: 'cue-table',
              payload: {
                headers: ['분류', '시제', '예시'],
                headerColumns: 2,
                rows: [
                  {
                    lineId: 'r-k5-1',
                    cells: [
                      { text: '동사', rowSpan: 2 },
                      '과거',
                      '갔어요',
                    ],
                  },
                  {
                    lineId: 'r-k5-2',
                    cells: ['현재', '가요'],
                  },
                ],
              },
            },
            {
              blockId: 'b-k2-fill',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i-k2-1',
                    segments: [
                      { kind: 'blank', blankId: 'bl-s', acceptedAnswers: ['가'], size: 's' },
                      { kind: 'blank', blankId: 'bl-m', acceptedAnswers: ['나'], size: 'm' },
                      { kind: 'blank', blankId: 'bl-l', acceptedAnswers: ['다'], size: 'l' },
                      { kind: 'blank', blankId: 'bl-line', acceptedAnswers: ['라'], size: 'line' },
                      { kind: 'blank', blankId: 'bl-default', acceptedAnswers: ['마'] },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(validDoc).success).toBe(true)

    const zeroHeaders = structuredClone(validDoc)
    const tblZero = zeroHeaders.pages[0]!.blocks[0]
    if (tblZero?.kind === 'cue-table') tblZero.payload.headerColumns = 0
    expect(ebookChapterDocumentSchema.safeParse(zeroHeaders).success).toBe(true)

    const tooManyHeaders = structuredClone(validDoc)
    const tblTooMany = tooManyHeaders.pages[0]!.blocks[0]
    if (tblTooMany?.kind === 'cue-table') tblTooMany.payload.headerColumns = 4
    const resTooMany = ebookChapterDocumentSchema.safeParse(tooManyHeaders)
    expect(resTooMany.success).toBe(false)

    const negativeHeaders = structuredClone(validDoc)
    const tblNeg = negativeHeaders.pages[0]!.blocks[0]
    if (tblNeg?.kind === 'cue-table') tblNeg.payload.headerColumns = -1
    expect(ebookChapterDocumentSchema.safeParse(negativeHeaders).success).toBe(false)

    const invalidBlankSize = structuredClone(validDoc)
    const fillBad = invalidBlankSize.pages[0]!.blocks[1]
    if (fillBad?.kind === 'exercise-fill' && fillBad.payload.items?.[0]?.segments?.[0]?.kind === 'blank') {
      ;(fillBad.payload.items[0].segments[0] as Record<string, unknown>).size = 'xl'
    }
    expect(ebookChapterDocumentSchema.safeParse(invalidBlankSize).success).toBe(false)
  })
})

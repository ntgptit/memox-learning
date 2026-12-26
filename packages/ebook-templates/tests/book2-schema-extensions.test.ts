import { describe, expect, it } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  ARTIFACT_CARD_VARIANTS,
  checkTranslationKeyCoverage,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  exerciseFillItemSchema,
  extractGradableItems,
  extractTranslationKeys,
  findUnexpectedLocalizedText,
  gradeExerciseBlock,
  isCustomTypeIdInVolume,
  isExerciseBlock,
  resolveCustomBlockRenderer,
  resolveCustomBlockTypeId,
  translationKey,
  validateCustomBlockPayload,
  type EbookAnswerValue,
  type EbookBlock,
  type EbookChapterDocument,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'
import {
  BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID,
  KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID,
  koreanGeneralBook2Manifest,
} from '../src/volumes/korean-general/book-2/manifest.ts'
import { getVolumeManifest, loadVolumeDefinition } from '../src/volumes/registry.ts'

type FillBlock = Extract<EbookBlock, { kind: 'exercise-fill' }>

function dialogueClozeBlock(): FillBlock {
  return {
    kind: 'exercise-fill',
    blockId: 'b2t-fill',
    exerciseVersion: 1,
    fallbackText: '대화를 읽고 빈칸을 채우세요.',
    payload: {
      layout: 'dialogue',
      items: [
        {
          itemId: 'b2t-ctx-1',
          isContext: true,
          speaker: '가',
          segments: [{ kind: 'text', text: '안녕하세요? 처음 뵙겠습니다.' }],
        },
        {
          itemId: 'b2t-q-1',
          speaker: '나',
          segments: [
            { kind: 'text', text: '네, ' },
            { kind: 'blank', blankId: 'b2t-q-1-b1', acceptedAnswers: ['반갑습니다', '반가워요'] },
            { kind: 'text', text: '.' },
          ],
        },
        {
          itemId: 'b2t-ctx-2',
          isContext: true,
          speaker: '가',
          segments: [{ kind: 'text', text: '어디에서 왔어요?' }],
        },
        {
          itemId: 'b2t-q-2',
          speaker: '나',
          segments: [
            { kind: 'blank', blankId: 'b2t-q-2-b1', acceptedAnswers: ['베트남'] },
            { kind: 'text', text: '에서 왔어요.' },
          ],
        },
        {
          itemId: 'b2t-q-3',
          isContext: false,
          prompt: '알맞은 말을 쓰세요.',
          promptBefore: '저는 학생',
          acceptedAnswers: ['이에요', '입니다'],
        },
      ],
    },
  }
}

function chapterWith(blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-2',
    chapterAccent: 'tertiary',
    pages: [{ pageId: 'b2t-p1', pageOrder: 1, pageLabel: '17', side: 'right', pageKind: 'listening', blocks }],
  }
}

function perfectAnswers(block: EbookExerciseBlock): Record<string, EbookAnswerValue> {
  const answers: Record<string, EbookAnswerValue> = {}
  for (const item of extractGradableItems(block)) {
    if (item.autoGraded && item.referenceAnswer !== null) answers[item.itemId] = item.referenceAnswer
  }
  return answers
}

describe('Book 2 additive schema v1: exercise-fill context lines', () => {
  it('parses a dialogue cloze that mixes isContext lines with blank lines', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(chapterWith([dialogueClozeBlock()]))
    expect(parsed.success).toBe(true)
  })

  it('excludes isContext rows from extractGradableItems, gradeExerciseBlock totals and answer keys', () => {
    const block = dialogueClozeBlock()
    const gradable = extractGradableItems(block)
    expect(gradable.map((item) => item.itemId)).toEqual(['b2t-q-1-b1', 'b2t-q-2-b1', 'b2t-q-3'])
    expect(gradable.every((item) => item.autoGraded)).toBe(true)
    expect(gradable.map((item) => item.itemId)).not.toContain('b2t-ctx-1')
    expect(gradable.map((item) => item.itemId)).not.toContain('b2t-ctx-2')

    const perfect = gradeExerciseBlock(block, perfectAnswers(block))
    expect(perfect.gradableCount).toBe(3)
    expect(perfect.correctCount).toBe(3)
    expect(perfect.items.map((item) => item.itemId)).toEqual(['b2t-q-1-b1', 'b2t-q-2-b1', 'b2t-q-3'])

    const empty = gradeExerciseBlock(block, {})
    expect(empty.gradableCount).toBe(3)
    expect(empty.items.every((item) => item.status === 'unanswered')).toBe(true)

    const contextAnswered = gradeExerciseBlock(block, {
      'b2t-ctx-1': { kind: 'text', value: '안녕하세요' },
      'b2t-q-1-b1': { kind: 'text', value: '반가워요' },
    })
    expect(contextAnswered.items.find((item) => item.itemId === 'b2t-ctx-1')).toBeUndefined()
    expect(contextAnswered.correctCount).toBe(1)
  })

  it('still rejects a non-context segments item with zero blanks (isContext omitted or false)', () => {
    const textOnly = { itemId: 'b2t-x', segments: [{ kind: 'text', text: '안녕하세요.' }] }
    expect(exerciseFillItemSchema.safeParse(textOnly).success).toBe(false)
    expect(exerciseFillItemSchema.safeParse({ ...textOnly, isContext: false }).success).toBe(false)
    expect(exerciseFillItemSchema.safeParse({ ...textOnly, isContext: true }).success).toBe(true)
  })

  it('rejects context items that carry blanks, answers, empty text or no segments', () => {
    expect(
      exerciseFillItemSchema.safeParse({
        itemId: 'b2t-x',
        isContext: true,
        segments: [
          { kind: 'text', text: '저는 ' },
          { kind: 'blank', blankId: 'b2t-x-b', acceptedAnswers: ['학생'] },
        ],
      }).success,
    ).toBe(false)
    expect(
      exerciseFillItemSchema.safeParse({
        itemId: 'b2t-x',
        isContext: true,
        acceptedAnswers: ['학생'],
        segments: [{ kind: 'text', text: '학생이에요.' }],
      }).success,
    ).toBe(false)
    expect(
      exerciseFillItemSchema.safeParse({ itemId: 'b2t-x', isContext: true, segments: [{ kind: 'text', text: '   ' }] }).success,
    ).toBe(false)
    expect(exerciseFillItemSchema.safeParse({ itemId: 'b2t-x', isContext: true, promptBefore: '안녕하세요.' }).success).toBe(false)
  })

  it('checks isContext text segments and item prompts for Vietnamese leaks', () => {
    const leaked = dialogueClozeBlock()
    const ctx = leaked.payload.items![0]!
    ctx.segments = [{ kind: 'text', text: 'Xin chào, rất vui được gặp bạn.' }]
    const prompted = leaked.payload.items![4]!
    prompted.prompt = 'Hãy điền vào chỗ trống.'

    const issues = findUnexpectedLocalizedText(chapterWith([leaked]))
    expect(issues.map((issue) => issue.path)).toEqual([
      'pages[0].blocks[0].payload.items[0].segments[0].text',
      'pages[0].blocks[0].payload.items[4].prompt',
    ])
    expect(findUnexpectedLocalizedText(chapterWith([dialogueClozeBlock()]))).toEqual([])
  })

  it('reports no exercise semantic change when only a context line is reworded', () => {
    const previous = chapterWith([dialogueClozeBlock()])
    const next = structuredClone(previous)
    const block = next.pages[0]!.blocks[0] as FillBlock
    block.payload.items![0]!.segments = [{ kind: 'text', text: '안녕하세요? 만나서 반가워요.' }]
    expect(diffExerciseSemantics(previous, next)).toEqual([])
  })
})

describe('Book 2 additive schema v1: exercise-fill item prompt and itemPrompt translation key', () => {
  it('accepts item.prompt and lists itemPrompt:<blockId>:<itemId> for every exercise-fill item', () => {
    const doc = chapterWith([dialogueClozeBlock()])
    const keys = extractTranslationKeys(doc)
    for (const itemId of ['b2t-ctx-1', 'b2t-q-1', 'b2t-ctx-2', 'b2t-q-2', 'b2t-q-3']) {
      expect(keys).toContain(translationKey.itemPrompt('b2t-fill', itemId))
    }

    const coverage = checkTranslationKeyCoverage(doc, {
      [translationKey.itemPrompt('b2t-fill', 'b2t-q-3')]: 'Điền từ thích hợp.',
      [translationKey.item('b2t-ctx-1')]: 'Xin chào? Rất vui được gặp.',
      [translationKey.prompt('b2t-fill')]: 'Đọc hội thoại và điền vào chỗ trống.',
    })
    expect(coverage).toEqual({ missing: [], unexpected: [], malformed: [] })
  })
})

describe('Book 2 additive schema v1: artifact-card variants', () => {
  it('lists the new known variants without dropping the Book 1 ones', () => {
    for (const variant of ['default', 'id-card', 'business-card', 'blog-post', 'memo', 'letter', 'sms', 'ticket', 'notice', 'profile-form']) {
      expect(ARTIFACT_CARD_VARIANTS).toContain(variant)
    }
  })

  it.each(['sms', 'ticket', 'notice', 'profile-form'])('parses an artifact-card with variant "%s"', (variant) => {
    const parsed = ebookBlockSchema.safeParse({
      kind: 'artifact-card',
      blockId: `b2t-card-${variant}`,
      payload: {
        variant,
        title: '알림',
        fields: [{ fieldId: `b2t-card-${variant}-f1`, label: '시간', value: '오후 2시' }],
        lines: [{ lineId: `b2t-card-${variant}-l1`, text: '도서관에서는 조용히 해 주세요.' }],
      },
    })
    expect(parsed.success).toBe(true)
    if (parsed.success && parsed.data.kind === 'artifact-card') expect(parsed.data.payload.variant).toBe(variant)
  })

  it('defaults an omitted variant to "default" and keeps unknown future variants readable', () => {
    const omitted = ebookBlockSchema.parse({ kind: 'artifact-card', blockId: 'b2t-card-a', payload: { title: '메모' } })
    expect(omitted.kind === 'artifact-card' ? omitted.payload.variant : null).toBe('default')
    const future = ebookBlockSchema.safeParse({ kind: 'artifact-card', blockId: 'b2t-card-b', payload: { variant: 'boarding-pass' } })
    expect(future.success).toBe(true)
  })
})

describe('Book 2 pronunciation-rule-box shared with Book 1 through the custom block registry', () => {
  const data = { tabLabel: '발음 규칙', ruleText: '받침 뒤에서 소리가 바뀝니다.', examples: [{ written: '읽어요', spoken: '일거요' }] }

  it('registers korean-general/book-2 metadata and an alias of the Book 1 rule box', () => {
    expect(koreanGeneralBook2Manifest).toMatchObject({
      templateKey: 'korean-general/book-2',
      templateVersion: 1,
      supportedSchemaVersions: [1],
    })
    expect(koreanGeneralBook2Manifest.supportedBlockKinds).toContain('custom')
    expect(getVolumeManifest('korean-general/book-2')).toBe(koreanGeneralBook2Manifest)
    expect(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID).toBe('korean-general/book-2:pronunciation-rule-box')
    expect(resolveCustomBlockTypeId(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID)).toBe(KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID)
  })

  it('validates book-2 and book-1 rule-box payloads with the same schema', () => {
    expect(validateCustomBlockPayload(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 1, data).status).toBe('valid')
    expect(validateCustomBlockPayload(KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 1, data).status).toBe('valid')
    expect(validateCustomBlockPayload(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 1, { examples: [] }).status).toBe('invalid')
    expect(validateCustomBlockPayload(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 2, data).status).toBe('unregistered')
    expect(validateCustomBlockPayload('korean-general/book-2:unknown-box', 1, data).status).toBe('unregistered')
  })

  it('keeps custom block ids inside their volume and finds a renderer by original id or alias', () => {
    expect(isCustomTypeIdInVolume(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBe(true)
    expect(isCustomTypeIdInVolume(KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBe(false)
    expect(isCustomTypeIdInVolume(KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-1')).toBe(true)

    const book2Renderers = { [BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID]: 'book-2-renderer' }
    expect(resolveCustomBlockRenderer(book2Renderers, BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBe('book-2-renderer')
    expect(resolveCustomBlockRenderer(book2Renderers, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBeUndefined()
    expect(resolveCustomBlockRenderer(book2Renderers, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID)).toBe('book-2-renderer')

    const targetKeyedRenderers = { [KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID]: 'shared-renderer' }
    expect(resolveCustomBlockRenderer(targetKeyedRenderers, BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBe('shared-renderer')
    expect(resolveCustomBlockRenderer(undefined, BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID)).toBeUndefined()
  })

  it('gives volumes 1 and 2 the same renderer for the rule box, each under its own type id only', async () => {
    const book1 = await loadVolumeDefinition('korean-general/book-1')
    const book2 = await loadVolumeDefinition('korean-general/book-2')
    const ofBook1 = resolveCustomBlockRenderer(book1?.customBlockRenderers, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-1')
    expect(ofBook1).toBeTypeOf('function')
    expect(resolveCustomBlockRenderer(book2?.customBlockRenderers, BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBe(ofBook1)
    expect(resolveCustomBlockRenderer(book1?.customBlockRenderers, BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-1')).toBeUndefined()
    expect(resolveCustomBlockRenderer(book2?.customBlockRenderers, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID, 'korean-general/book-2')).toBeUndefined()
  })
})

describe('Book 2 additive schema v1: Book 1 backwards compatibility', () => {
  const fixtures: Array<[string, EbookChapterDocument]> = [
    ['korean-general book-1 unit-1', KOREAN_GENERAL_UNIT1_DOCUMENT],
    ['sample chapter', SAMPLE_CHAPTER_DOC],
  ]

  it.each(fixtures)('%s still parses to an identical document', (_name, doc) => {
    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data).toEqual(doc)
  })

  it.each(fixtures)('%s still grades every auto-graded item correct with reference answers', (_name, doc) => {
    for (const page of doc.pages) {
      for (const block of page.blocks) {
        if (!isExerciseBlock(block)) continue
        const gradable = extractGradableItems(block)
        const result = gradeExerciseBlock(block, perfectAnswers(block))
        const graded = gradable.filter((item) => item.autoGraded)
        expect(result.items.map((item) => item.itemId)).toEqual(graded.map((item) => item.itemId))
        for (const [idx, item] of result.items.entries()) {
          const expected = graded[idx]!
          if (expected.autoGraded && expected.referenceAnswer !== null) expect(item.status).toBe('correct')
        }
      }
    }
  })

  it('only adds itemPrompt keys for exercise-fill items to the Book 1 translation key set', () => {
    const keys = new Set(extractTranslationKeys(KOREAN_GENERAL_UNIT1_DOCUMENT))
    for (const page of KOREAN_GENERAL_UNIT1_DOCUMENT.pages) {
      for (const block of page.blocks) {
        if (block.kind !== 'exercise-fill') continue
        expect(keys.has(translationKey.prompt(block.blockId))).toBe(true)
        for (const item of block.payload.items!) expect(keys.has(translationKey.itemPrompt(block.blockId, item.itemId))).toBe(true)
      }
    }
  })
})

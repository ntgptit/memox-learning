import { describe, expect, it } from 'vitest'

import { ebookChapterDocumentSchema, exerciseBlockGroups, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { KGIU_SUPPORTED_APPEARANCES_BY_KIND } from '../src/series/korean-grammar-in-use/supported-appearances.ts'

const IMG = '11111111-1111-4111-8111-111111111111'

function parse(...blocks: ReadonlyArray<Record<string, unknown>>): ReturnType<typeof ebookChapterDocumentSchema.safeParse> {
  return ebookChapterDocumentSchema.safeParse({
    schemaVersion: 1,
    templateKey: 'korean-grammar-in-use/beginner',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks }],
  })
}

function firstPayload(...blocks: ReadonlyArray<Record<string, unknown>>): Record<string, unknown> {
  const result = parse(...blocks)
  expect(result.success ? [] : result.error.issues).toEqual([])
  const block = (result.data as EbookChapterDocument).pages[0]?.blocks[0]
  return (block?.payload ?? {}) as Record<string, unknown>
}

function messages(...blocks: ReadonlyArray<Record<string, unknown>>): string[] {
  const result = parse(...blocks)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

const blank = (id: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  kind: 'blank',
  blankId: id,
  acceptedAnswers: ['바다'],
  ...extra,
})

const fill = (payload: Record<string, unknown>): Record<string, unknown> => ({
  blockId: 'f',
  kind: 'exercise-fill',
  exerciseVersion: 1,
  payload,
})

describe('UI-12 schema: fields the KGIU data may declare', () => {
  it('K57: a table cell line keeps its speaker', () => {
    const block = {
      blockId: 't',
      kind: 'cue-table',
      payload: {
        headers: ['가', '나'],
        rows: [{ lineId: 'r1', cells: [{ text: '', lines: [{ lineId: 'l1', speaker: 'B①', text: '산에 가요.' }] }, '강'] }],
      },
    }
    expect(firstPayload(block)).toEqual(block.payload)
    const rows = block.payload.rows
    expect(parse({ ...block, payload: { ...block.payload, rows: [{ ...rows[0], cells: [{ text: '', lines: [{ lineId: 'l1', speaker: '', text: '산' }] }, '강'] }] } }).success).toBe(false)
  })

  it('K58: bubble lines live on fill, choice and dialogue lines and come before the sentence', () => {
    const bubble = { lineId: 'l1', speaker: '유나', bubble: 'speech', segments: [{ kind: 'text', text: '어디예요?' }] }
    const thought = { lineId: 'l2', bubble: 'thought', segments: [{ kind: 'text', text: '(1) ' }, blank('b1')] }
    const sentence = { lineId: 'l3', segments: [{ kind: 'text', text: '유나는 ' }, blank('b2')] }
    const good = fill({ items: [{ itemId: 'q1', assetId: IMG, lines: [bubble, thought, sentence] }] })
    expect(firstPayload(good)).toEqual(good.payload)
    expect(messages(fill({ items: [{ itemId: 'q1', assetId: IMG, lines: [sentence, bubble] }] }))).toEqual([
      'picture bubbles are read before the sentence, so bubble lines come first',
    ])
    const choice = (lines: ReadonlyArray<Record<string, unknown>>): Record<string, unknown> => ({
      blockId: 'c',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'q1', lines, options: [{ optionId: 'o1', label: '산' }, { optionId: 'o2', label: '강' }], correctOptionIds: ['o1'] }] },
    })
    expect(parse(choice([{ lineId: 'l1', bubble: 'thought', text: '산일까?' }, { lineId: 'l2', text: '산이에요.' }])).success).toBe(true)
    expect(parse(choice([{ lineId: 'l2', text: '산이에요.' }, { lineId: 'l1', bubble: 'thought', text: '산일까?' }])).success).toBe(false)
    const dialogue = {
      blockId: 'd',
      kind: 'dialogue',
      payload: { speakers: [{ speakerId: 's', name: '유나' }], lines: [{ lineId: 'l1', speakerId: 's', text: '산이다!', bubble: 'thought' }] },
    }
    expect(firstPayload(dialogue)).toEqual(dialogue.payload)
  })

  it('K59: exercise-match takes exactly two column heads', () => {
    const match = (columnHeads: readonly string[]): Record<string, unknown> => ({
      blockId: 'm',
      kind: 'exercise-match',
      exerciseVersion: 1,
      payload: {
        columnHeads,
        leftItems: [{ itemId: 'a', label: '산' }, { itemId: 'b', label: '강' }],
        rightOptions: [{ optionId: 'x', label: '높다' }, { optionId: 'y', label: '길다' }],
        pairs: [{ itemId: 'a', optionId: 'x' }, { itemId: 'b', optionId: 'y' }],
      },
    })
    expect(firstPayload(match(['(가)', '(나)'])).columnHeads).toEqual(['(가)', '(나)'])
    expect(parse(match(['(가)'])).success).toBe(false)
  })

  it('K60: fill groups carry their own number, picture place and picture width', () => {
    const group = (id: string, extra: Record<string, unknown>): Record<string, unknown> => ({
      groupId: id,
      prompt: '그림을 보세요.',
      items: [{ itemId: `${id}-q`, segments: [blank(`${id}-b`)] }],
      ...extra,
    })
    const payload = {
      groups: [group('g1', { assetId: IMG, numberHidden: true, mediaPlacement: 'left', mediaWidthPercent: 30 }), group('g2', { assetId: IMG, mediaPlacement: 'above', mediaWidthPercent: 100 })],
    }
    const parsed = firstPayload(fill(payload))
    expect(parsed).toEqual(payload)
    expect(exerciseBlockGroups(parsed as Parameters<typeof exerciseBlockGroups>[0])?.[0]).toMatchObject({ numberHidden: true, mediaPlacement: 'left', mediaWidthPercent: 30 })
    expect(messages(fill({ groups: [group('g1', { mediaPlacement: 'left', mediaWidthPercent: 30 }), group('g2', {})] }))).toEqual([
      'mediaPlacement places the group picture, so it needs assetId',
      'mediaWidthPercent places the group picture, so it needs assetId',
    ])
  })

  it('K61, K63: rest blanks and pictures above the sentence', () => {
    const payload = { mediaPlacement: 'above', items: [{ itemId: 'q1', assetId: IMG, segments: [{ kind: 'text', text: '네, ' }, blank('b1', { size: 'rest' })] }] }
    const block = { ...fill(payload), appearance: 'columns-2' }
    expect(firstPayload(block)).toEqual(payload)
    expect(parse({ ...block, payload: { ...payload, mediaPlacement: 'left' } }).success).toBe(false)
  })

  it('K64, K66, K67, K69: galleries, passages, diagrams and dotted frames', () => {
    const items = [{ itemId: 'i1', assetId: IMG, alt: '산' }]
    const cases = [
      { blockId: 'g', kind: 'illustration-gallery', appearance: 'timeline', payload: { items, frameStyle: 'dotted' } },
      { blockId: 'r', kind: 'reading-passage', payload: { columns: 3, paragraphs: [{ lineId: 'l1', text: '산에 가요.' }] } },
      { blockId: 'l', kind: 'labeled-diagram', payload: { assetId: IMG, alt: '산', labelStyle: 'plain', hotspots: [{ itemId: 'h1', label: '산', x: 1, y: 2 }] } },
      { blockId: 'e', kind: 'example-box', payload: { frameStyle: 'dotted', lines: [{ lineId: 'l1', text: '산에 가요.' }] } },
    ]
    for (const block of cases) expect(firstPayload(block)).toEqual(block.payload)
    expect(parse({ ...cases[1], payload: { ...cases[1]?.payload, columns: 4 } }).success).toBe(false)
    expect(parse({ ...cases[3], payload: { ...cases[3]?.payload, frameStyle: 'solid' } }).success).toBe(false)
  })

  it('part C: label translations, picture column of an example box, picture beside the next block', () => {
    const cases = [
      { blockId: 'l', kind: 'labeled-diagram', payload: { assetId: IMG, alt: '산', labelStyle: 'plain', labelTranslation: 'below', hotspots: [{ itemId: 'h1', label: '산', x: 1, y: 2 }] } },
      { blockId: 'e', kind: 'example-box', payload: { mediaWidthPercent: 40, lines: [{ lineId: 'l1', text: '산에 가요.', assetId: IMG, alt: '산' }] } },
      { blockId: 'i', kind: 'illustration', payload: { assetId: IMG, alt: '산', besideNext: 'right' } },
    ]
    for (const block of cases) expect(firstPayload(block)).toEqual(block.payload)
    expect(parse({ ...cases[0], payload: { ...cases[0]?.payload, labelTranslation: 'above' } }).success).toBe(false)
    expect(parse({ ...cases[1], payload: { ...cases[1]?.payload, mediaWidthPercent: 10 } }).success).toBe(false)
    expect(parse({ ...cases[2], payload: { ...cases[2]?.payload, besideNext: 'above' } }).success).toBe(false)
  })

  it('K64, K68: the new appearances pass the strict guard list', () => {
    expect(KGIU_SUPPORTED_APPEARANCES_BY_KIND['illustration-gallery']).toEqual(expect.arrayContaining(['comic-5', 'timeline']))
    expect(KGIU_SUPPORTED_APPEARANCES_BY_KIND['section-heading']).toEqual(expect.arrayContaining(['tab', 'topic', 'word-box']))
  })
})

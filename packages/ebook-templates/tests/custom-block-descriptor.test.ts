import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  clearCustomBlockValidators,
  collectEbookDocumentIds,
  collectPageEvidenceAnchors,
  customBlockRevealPolicy,
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  getCustomBlockDescriptor,
  registerCustomBlockAlias,
  registerCustomBlockValidator,
  translationKey,
  type CustomBlockDescriptor,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

const TYPE = 'demo/vol-1:secret-script'
const ALIAS = 'demo/vol-2:secret-script'
const anyData = z.record(z.string(), z.unknown())

function register(descriptor?: CustomBlockDescriptor, payloadVersion = 1): void {
  registerCustomBlockValidator({ customTypeId: TYPE, payloadVersion, schema: anyData, descriptor })
}

const custom = (blockId: string, data: Record<string, unknown> = {}, payloadVersion = 1, customTypeId = TYPE) => ({
  blockId,
  kind: 'custom' as const,
  payload: { customTypeId, payloadVersion, fallbackText: 'fallback', data },
})
const choice = (blockId: string) => ({
  blockId,
  kind: 'exercise-choice' as const,
  exerciseVersion: 1,
  payload: {
    items: [
      {
        itemId: `${blockId}-q1`,
        prompt: 'Prompt',
        options: [
          { optionId: `${blockId}-o1`, label: '①' },
          { optionId: `${blockId}-o2`, label: '②' },
        ],
        correctOptionIds: [`${blockId}-o1`],
      },
    ],
  },
})
const docOf = (...blocks: unknown[]): EbookChapterDocument =>
  ({
    schemaVersion: 1,
    templateKey: 'demo/vol-1',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'exercise-page', blocks }],
  }) as unknown as EbookChapterDocument
const issuesOf = (doc: EbookChapterDocument): string[] => {
  const parsed = ebookChapterDocumentSchema.safeParse(doc)
  return parsed.success ? [] : parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
}

beforeEach(() => clearCustomBlockValidators())

describe('CustomBlockDescriptor: what Core knows of a custom block without drawing it', () => {
  it('shows a type nobody described, and has no descriptor for it', () => {
    expect(getCustomBlockDescriptor(TYPE, 1)).toBeUndefined()
    expect(customBlockRevealPolicy(TYPE)).toBe('always')
    register()
    expect(getCustomBlockDescriptor(TYPE, 1)).toBeUndefined()
    expect(customBlockRevealPolicy(TYPE)).toBe('always')
  })

  it('keeps the reveal policy of a type for every version of its payload and through an alias', () => {
    const descriptor: CustomBlockDescriptor = { revealPolicy: 'after-check' }
    register(descriptor)
    registerCustomBlockAlias(ALIAS, TYPE)
    expect(getCustomBlockDescriptor(TYPE, 1)).toBe(descriptor)
    expect(getCustomBlockDescriptor(ALIAS, 1)).toBe(descriptor)
    expect(getCustomBlockDescriptor(TYPE, 2)).toBeUndefined()
    expect(customBlockRevealPolicy(TYPE)).toBe('after-check')
    expect(customBlockRevealPolicy(ALIAS)).toBe('after-check')
    register({}, 2)
    expect(customBlockRevealPolicy(TYPE)).toBe('after-check')
  })

  it('refuses a page that holds an after-check block and no exercise to check', () => {
    register({ revealPolicy: 'after-check' })
    expect(issuesOf(docOf(custom('s1')))).toEqual([
      `pages.0.blocks.0: custom block "${TYPE}" is shown only after a check and needs a checkable exercise block on the same page`,
    ])
    expect(issuesOf(docOf(choice('ex1'), custom('s1')))).toEqual([])
    expect(issuesOf(docOf(custom('s2', {}, 2)))).toHaveLength(1)
  })

  it('takes the line and cue ids a block declares into the ids of the chapter', () => {
    register({
      referencedIdsAndCues: (data) => [
        { scope: 'cue', id: String(data.cue), path: ['cue'] },
        { scope: 'line', id: String(data.line), path: ['lines', 0, 'lineId'] },
      ],
    })
    const doc = docOf(custom('s1', { cue: 'cue-1', line: 'line-1' }), custom('s2', { cue: 'cue-2', line: 'line-1' }))
    expect(issuesOf(doc)).toEqual(['pages.0.blocks.1.payload.data.lines.0.lineId: Duplicate lineId "line-1" within chapter'])
    expect(issuesOf(docOf(custom('s1', { cue: 'cue-1', line: 'line-1' }), custom('s2', { cue: 'cue-1', line: 'line-2' })))).toEqual([
      'pages.0.blocks.1.payload.data.cue: Duplicate cueId "cue-1" within chapter',
    ])
    const ids = collectEbookDocumentIds(doc)
    expect(ids.has('line-1')).toBe(true)
    expect(ids.has('cue-1')).toBe(false)
  })

  it('addresses a chart inside a block as blockId-suffix, in ids, translation keys and anchors', () => {
    register({
      embeddedCharts: () => [
        { idSuffix: 'p0', path: ['panels', 0], chart: { sourceNote: 'S', captionBadge: 'B', categoryIds: ['c1'], seriesIds: ['s1'] } },
        { idSuffix: 'p1', path: ['panels', 1], chart: null },
        { idSuffix: 'p2', path: ['panels', 2], chart: { categoryIds: [], seriesIds: [] } },
      ],
    })
    const doc = docOf(custom('blk'))
    expect(issuesOf(doc)).toEqual([])
    const ids = collectEbookDocumentIds(doc)
    expect(['blk-p0', 'blk-p1', 'blk-p2'].every((id) => ids.has(id))).toBe(true)
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(
      expect.arrayContaining([
        translationKey.block('blk-p0'),
        translationKey.caption('blk-p0'),
        translationKey.chartCaptionBadge('blk-p0'),
        translationKey.chartCategory('blk-p0', 'c1'),
        translationKey.chartSeries('blk-p0', 's1'),
        translationKey.block('blk-p2'),
      ]),
    )
    expect(keys).not.toContain(translationKey.block('blk-p1'))
    expect(keys).not.toContain(translationKey.caption('blk-p2'))
    expect([...collectPageEvidenceAnchors(doc.pages[0]!)]).toEqual(['chart:blk-p0:c1'])
    expect(issuesOf(docOf({ blockId: 'blk-p1', kind: 'divider', payload: {} }, custom('blk')))).toEqual([
      'pages.0.blocks.1.payload.data.panels.1: Derived chart blockId "blk-p1" collides with another blockId in chapter',
    ])
  })

  it('reads the inline anchors of the texts a block prints', () => {
    register({ printedTexts: (data) => [String(data.title), String(data.body)] })
    const doc = docOf(custom('s1', { title: 'T [[k1|x]]', body: 'B [[k2|y]]' }))
    expect([...collectPageEvidenceAnchors(doc.pages[0]!)]).toEqual(['inline:k1', 'inline:k2'])
  })

  it('adds the translation keys a block declares to those of the block and its fields', () => {
    register({ translationKeys: (data) => [translationKey.line(String(data.line))] })
    expect(extractTranslationKeys(docOf(custom('s1', { line: 'line-9' })))).toEqual(
      expect.arrayContaining([translationKey.block('s1'), translationKey.customField('s1', 'line'), translationKey.line('line-9')]),
    )
  })

  it('reads the data of a payload version only with the descriptor registered for that version', () => {
    register({
      referencedIdsAndCues: () => [{ scope: 'line', id: 'line-v1', path: ['x'] }],
      printedTexts: () => ['[[k1|x]]'],
      embeddedCharts: () => [{ idSuffix: 'p0', path: ['p'], chart: null }],
      translationKeys: () => [translationKey.line('line-v1')],
    })
    const doc = docOf(custom('s1', {}, 2))
    expect(collectEbookDocumentIds(doc).has('line-v1')).toBe(false)
    expect(collectEbookDocumentIds(doc).has('s1-p0')).toBe(false)
    expect([...collectPageEvidenceAnchors(doc.pages[0]!)]).toEqual([])
    expect(extractTranslationKeys(doc)).not.toContain(translationKey.line('line-v1'))
  })
})

import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import {
  collectDocumentBlocks,
  computeAnchorCompletionPct,
  resolveReadingAnchor,
} from './reading-anchor'

const SAMPLE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '31',
      pageKind: 'chapter-opener',
      blocks: [
        { blockId: 'b1', kind: 'section-heading', payload: { title: '소개', subtitle: 'Intro', level: 1 } },
        { blockId: 'b2', kind: 'page-note', payload: { tone: 'info', title: 'Goals', body: 'Hello world' } },
      ],
    },
    {
      pageId: 'p2',
      pageOrder: 2,
      pageLabel: '32',
      pageKind: 'reading-page',
      blocks: [
        {
          blockId: 'b3',
          kind: 'reading-passage',
          payload: {
            title: 'Passage',
            paragraphs: [
              { lineId: 'l1', text: '안녕하세요?' },
              { lineId: 'l2', text: '저는 학생입니다.' },
            ],
          },
        },
        { blockId: 'b4', kind: 'divider', payload: { style: 'solid' } },
      ],
    },
  ],
}

describe('reading-anchor', () => {
  it('collects document blocks in reading order with text lengths', () => {
    const blocks = collectDocumentBlocks(SAMPLE_DOC)
    expect(blocks.map((b) => [b.pageId, b.blockId, b.blockPosition])).toEqual([
      ['p1', 'b1', 0],
      ['p1', 'b2', 1],
      ['p2', 'b3', 2],
      ['p2', 'b4', 3],
    ])
    expect(blocks[1]?.textLength).toBeGreaterThan(0)
    expect(blocks[2]?.textLength).toBeGreaterThan(0)
    expect(blocks[3]?.textLength).toBe(0)
  })

  it('defaults to the first block when no saved anchor exists', () => {
    expect(resolveReadingAnchor(SAMPLE_DOC, null)).toEqual({
      pageId: 'p1',
      blockId: 'b1',
      charOffset: 0,
      blockPosition: 0,
      fellBack: false,
    })
  })

  it('clamps charOffset safely within the anchored block text length', () => {
    const blocks = collectDocumentBlocks(SAMPLE_DOC)
    const b2Length = blocks[1]?.textLength ?? 0
    const clampedHigh = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p1',
      blockId: 'b2',
      charOffset: 9999,
      blockPosition: 1,
    })
    expect(clampedHigh).toEqual({
      pageId: 'p1',
      blockId: 'b2',
      charOffset: b2Length,
      blockPosition: 1,
      fellBack: false,
    })

    const clampedLow = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p1',
      blockId: 'b2',
      charOffset: -42,
      blockPosition: 1,
    })
    expect(clampedLow?.charOffset).toBe(0)
    expect(clampedLow?.fellBack).toBe(false)
  })

  it('falls back to the nearest preceding existing block when anchored block was removed in a newer revision', () => {
    const resolved = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p2',
      blockId: 'b-deleted-in-v2',
      charOffset: 12,
      blockPosition: 2,
    })
    expect(resolved).toEqual({
      pageId: 'p1',
      blockId: 'b2',
      charOffset: 0,
      blockPosition: 1,
      fellBack: true,
    })
  })

  it('falls back to the first block when a removed block was at position 0 or page vanished', () => {
    const atZero = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p1',
      blockId: 'b-gone',
      charOffset: 5,
      blockPosition: 0,
    })
    expect(atZero).toEqual({
      pageId: 'p1',
      blockId: 'b1',
      charOffset: 0,
      blockPosition: 0,
      fellBack: true,
    })

    const beyondEnd = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p99',
      blockId: 'b-gone',
      charOffset: 5,
      blockPosition: 50,
    })
    expect(beyondEnd).toEqual({
      pageId: 'p2',
      blockId: 'b4',
      charOffset: 0,
      blockPosition: 3,
      fellBack: true,
    })
  })

  it('falls back to the first block of saved page when blockPosition is null and blockId was removed', () => {
    const resolved = resolveReadingAnchor(SAMPLE_DOC, {
      pageId: 'p2',
      blockId: 'b-gone',
      charOffset: 8,
      blockPosition: null,
    })
    expect(resolved).toEqual({
      pageId: 'p2',
      blockId: 'b3',
      charOffset: 0,
      blockPosition: 2,
      fellBack: true,
    })
  })

  it('computes clamped completion percentages from block position', () => {
    expect(computeAnchorCompletionPct(0, 4)).toBe(25)
    expect(computeAnchorCompletionPct(3, 4)).toBe(100)
    expect(computeAnchorCompletionPct(0, 0)).toBe(0)
  })
})

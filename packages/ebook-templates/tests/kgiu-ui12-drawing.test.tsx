import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u12b', chapterId: 'ch-u12b', revisionId: 'rev-u12b' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick }) => <button type="button" onClick={onClick}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'en',
    translations: {},
  }
}

async function draw(level: string, ...blocks: unknown[]) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks: blocks as EbookBlock[] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={makeHost()} volume={volume!} mode="crafted" />).container
}

const text = (value: string) => ({ kind: 'text', text: value })
const blank = (blankId: string, extra: Record<string, unknown> = {}) => ({ kind: 'blank', blankId, acceptedAnswers: ['바다'], ...extra })
const fill = (payload: Record<string, unknown>, appearance?: string) => ({ blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1, appearance, payload: { prompt: '쓰세요.', ...payload } })
const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)]
const words = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const isBefore = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('K57: speakers of table cell lines', () => {
  const table = (lines: unknown[]) => ({
    blockId: 't',
    kind: 'cue-table',
    appearance: 'compare-table',
    payload: { headers: ['산', '강'], rows: [{ lineId: 'r1', cells: [{ text: '', lines }, '물'] }] },
  })

  it('draws the label in its own column, and no column when no line declares a speaker', async () => {
    const el = await draw('beginner', table([{ lineId: 'l1', speaker: '가', text: '산에 가요?' }, { lineId: 'l2', speaker: '나', text: '네, 가요.' }]))
    const cell = el.querySelector('[data-cell-speakers]')!
    expect(all(cell, '[data-cell-line-speaker]').map(words)).toEqual(['가', '나'])
    expect(all(cell, '[data-cell-line-speaker]').map((n) => words(n.nextElementSibling))).toEqual(['산에 가요?', '네, 가요.'])
    cleanup()
    const plain = await draw('beginner', table([{ lineId: 'l1', text: '산에 가요?' }]))
    expect(plain.querySelector('[data-cell-speakers]')).toBeNull()
  })
})

describe('K58: picture bubbles', () => {
  const lines = [
    { lineId: 'b1', speaker: '유나', bubble: 'speech', segments: [text('어디예요?')] },
    { lineId: 'b2', bubble: 'thought', segments: [text('혹시 '), blank('k1')] },
    { lineId: 's1', segments: [text('유나는 '), blank('k2')] },
  ]

  it.each(['beginner', 'intermediate', 'advanced'])('%s: picture, bubbles, then the sentence; the name is for screen readers', async (level) => {
    const el = await draw(level, fill({ items: [{ itemId: 'q1', assetId: 'pic', alt: '산', lines }] }))
    const bubbles = all(el, '[data-bubble]')
    expect(bubbles.map((b) => b.getAttribute('data-bubble'))).toEqual(['speech', 'thought'])
    expect(words(bubbles[0]!.querySelector('.sr-only'))).toContain('유나')
    expect(bubbles[1]!.querySelector('input, textarea')).not.toBeNull()
    const picture = el.querySelector('[data-bubble-scene] [data-media-slot]')!
    const sentence = all(el, '.eb-f-text').find((n) => !n.closest('[data-bubble]') && words(n)?.startsWith('유나는'))!
    expect(isBefore(picture, bubbles[0]!) && isBefore(bubbles[1]!, sentence)).toBe(true)
    expect(all(el, '.eb-f-who')).toHaveLength(0)
  })

  it('draws bubble lines of a dialogue and leaves the other lines as they are', async () => {
    const el = await draw('advanced', {
      blockId: 'd',
      kind: 'dialogue',
      payload: { speakers: [{ speakerId: 's', name: '유나' }], lines: [{ lineId: 'l1', speakerId: 's', text: '산이다!', bubble: 'thought' }, { lineId: 'l2', speakerId: 's', text: '산이에요.' }] },
    })
    expect(all(el, '[data-bubble="thought"]').map((b) => b.getAttribute('data-bubble-line'))).toEqual(['l1'])
    expect(all(el, '[data-bubble]')).toHaveLength(1)
    expect(words(el)).toContain('산이에요.')
  })
})

describe('K59–K61, K63: exercises', () => {
  it('K59: both match columns get their head and their name', async () => {
    const match = (extra: Record<string, unknown>) => ({
      blockId: 'm',
      kind: 'exercise-match',
      exerciseVersion: 1,
      payload: {
        ...extra,
        leftItems: [{ itemId: 'a', label: '산' }, { itemId: 'b', label: '강' }],
        rightOptions: [{ optionId: 'x', label: '높다' }, { optionId: 'y', label: '길다' }],
        pairs: [{ itemId: 'a', optionId: 'x' }, { itemId: 'b', optionId: 'y' }],
      },
    })
    const el = await draw('beginner', match({ columnHeads: ['(가)', '(나)'] }))
    expect(all(el, '[data-match-head]').map(words)).toEqual(['(가)', '(나)'])
    expect(all(el, '[role="group"][aria-label="(가)"] [data-match-left]')).toHaveLength(2)
    expect(all(el, '[role="group"][aria-label="(나)"] [data-match-right]')).toHaveLength(2)
    cleanup()
    expect((await draw('beginner', match({}))).querySelector('[data-match-head]')).toBeNull()
  })

  it('K60: a hidden group number stays in the accessible name; the picture keeps its declared place', async () => {
    const group = (id: string, extra: Record<string, unknown>) => ({ groupId: id, assetId: 'pic', alt: '산', items: [{ itemId: `${id}-q`, segments: [blank(`${id}-b`)] }], ...extra })
    const el = await draw('advanced', fill({ groups: [group('g1', { numberHidden: true, mediaPlacement: 'left', mediaWidthPercent: 30 }), group('g2', { mediaPlacement: 'above', mediaWidthPercent: 90 })] }))
    const [first, second] = all(el, '[data-item-group]')
    expect(first!.querySelector('[data-item-group-number]')).toBeNull()
    expect(first!.getAttribute('aria-label')).toBe('산')
    expect(second!.querySelector('[data-item-group-number]')).not.toBeNull()
    expect(first!.outerHTML).toContain('30%')
    expect(first!.hasAttribute('data-picture-left')).toBe(true)
    expect(second!.getAttribute('data-group-media')).toBe('above')
  })

  it('K61: a rest blank is a wrapping field and takes its punctuation with it', async () => {
    const el = await draw('intermediate', fill({ items: [{ itemId: 'q1', segments: [text('네, '), blank('b1', { size: 'rest' }), text('.')] }] }))
    const field = el.querySelector('[data-blank-size="rest"]')!
    expect(field).not.toBeNull()
    const dot = all(el, '[data-flow-word]').find((n) => words(n) === '.')
    expect(dot ? isBefore(field, dot) : words(field.closest('.eb-f-text'))?.endsWith('.')).toBe(true)
  })

  it('K63: the picture stands above the sentence only when declared', async () => {
    const items = [1, 2].map((n) => ({ itemId: `q${n}`, assetId: `pic${n}`, alt: '산', segments: [text('여기는 '), blank(`b${n}`)] }))
    const el = await draw('intermediate', fill({ mediaPlacement: 'above', items }, 'columns-2'))
    expect(all(el, '[data-media-above]')).toHaveLength(2)
    cleanup()
    expect((await draw('intermediate', fill({ items }, 'columns-2'))).querySelector('[data-media-above]')).toBeNull()
  })
})

describe('K64, K66, K67, K69: pictures, passages and frames', () => {
  const items = [1, 2, 3].map((n) => ({ itemId: `i${n}`, assetId: `pic${n}`, alt: `그림 ${n}`, caption: `${n}월 1일\n산에 갔어요.` }))

  it('K64: the comic strip is an ordered list; the time line alternates above and below its axis', async () => {
    const strip = await draw('beginner', { blockId: 'g', kind: 'illustration-gallery', appearance: 'comic-5', payload: { items } })
    expect(all(strip, 'ol[data-appearance="comic-5"] > [data-comic-frame]')).toHaveLength(3)
    cleanup()
    const line = await draw('beginner', { blockId: 'g', kind: 'illustration-gallery', appearance: 'timeline', payload: { items } })
    expect(all(line, '[data-timeline-item]').map((n) => n.getAttribute('data-timeline-item'))).toEqual(['above', 'below', 'above'])
    expect(words(line.querySelector('[data-timeline-date]'))).toBe('1월 1일')
  })

  it('K66: passage columns', async () => {
    const read = (extra: Record<string, unknown>) => ({ blockId: 'r', kind: 'reading-passage', payload: { ...extra, paragraphs: [1, 2, 3].map((n) => ({ lineId: `l${n}`, text: `${n}번 산이에요.` })) } })
    const el = await draw('intermediate', read({ columns: 3 }))
    expect(el.querySelector('[data-paragraph-columns]')?.getAttribute('data-paragraph-columns')).toBe('3')
    cleanup()
    expect((await draw('intermediate', read({}))).querySelector('[data-paragraph-columns]')).toBeNull()
  })

  it('K67: plain labels stay buttons with their name', async () => {
    const el = await draw('beginner', { blockId: 'l', kind: 'labeled-diagram', payload: { assetId: 'pic', alt: '산', labelStyle: 'plain', hotspots: [{ itemId: 'h1', label: '나무', x: 50, y: 50 }] } })
    expect(el.querySelector('[data-label-style="plain"] button.eb-diagram-pin')?.getAttribute('aria-label')).toContain('나무')
  })

  it('K69: one dotted frame holds the whole block', async () => {
    const el = await draw('beginner', { blockId: 'e', kind: 'example-box', payload: { frameStyle: 'dotted', lines: [{ lineId: 'l1', text: '산에 가요.' }, { lineId: 'l2', text: '강에 가요.', groupStart: true }] } })
    expect(all(el, '[data-frame-style="dotted"]')).toHaveLength(1)
    expect(words(el.querySelector('[data-frame-style="dotted"]'))).toContain('강에 가요.')
    cleanup()
    const gallery = await draw('beginner', { blockId: 'g', kind: 'illustration-gallery', appearance: 'grid-3', payload: { frameStyle: 'dotted', items } })
    expect(all(gallery, '[data-frame-style="dotted"] figure')).toHaveLength(3)
  })
})

describe('K68: appendix headings of Beginner', () => {
  it.each(['tab', 'topic', 'word-box'])('%s is drawn in its own shape and stays a heading', async (look) => {
    const el = await draw('beginner', { blockId: 'h', kind: 'section-heading', appearance: look, payload: { title: '**산** mountain', badge: '01', level: 2 } })
    const node = el.querySelector(`[data-kgiu-heading="${look}"]`)!
    expect(words(node.querySelector('h2, h3, h4'))).toContain('산 mountain')
  })
})

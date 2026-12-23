import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { markSignAndPhraseCells } from '../src/series/korean-grammar-in-use/cue-table-helpers.tsx'
import { groupPageBlocks } from '../src/series/korean-grammar-in-use/page-pairs.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(translations: Record<string, string>): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u12c', chapterId: 'ch-u12c', revisionId: 'rev-u12c' },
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
    translations,
  }
}

async function draw(level: string, blocks: unknown[], translations: Record<string, string> = {}) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks: blocks as EbookBlock[] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={makeHost(translations)} volume={volume!} mode="crafted" />).container
}

const words = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)]
const text = (value: string) => ({ kind: 'text', text: value })
const blank = (blankId: string) => ({ kind: 'blank', blankId, acceptedAnswers: ['바다'] })
const picture = (blockId: string, extra: Record<string, unknown> = {}) => ({ blockId, kind: 'illustration', payload: { assetId: blockId, alt: '산', ...extra } })
const note = (blockId: string, extra: Record<string, unknown> = {}) => ({ blockId, kind: 'page-note', appearance: 'prose', payload: { body: '산입니다.', ...extra } })
const diagram = (blockId: string) => ({ blockId, kind: 'cue-table', appearance: 'sentence', payload: { headers: ['산', '강'], rows: [{ lineId: `${blockId}-r`, cells: ['산이', '커요'] }] } })
const fill = (appearance: string, payload: Record<string, unknown>) => ({ blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1, appearance, payload: { prompt: '쓰세요.', ...payload } })
const groupsOf = (...blocks: unknown[]) => groupPageBlocks(blocks as EbookBlock[])

describe('blocks printed side by side', () => {
  it('pairs a picture with the next block only when the data says so, and never across frames', () => {
    const paired = groupsOf(picture('a', { besideNext: 'right', widthPercent: 35 }), note('b'), note('c'))
    expect(paired.groupByLeadId.get('a')).toMatchObject({ layout: 'beside-right', pictureWidthPercent: 35 })
    expect([...paired.followerIds]).toEqual(['b'])
    expect(groupsOf(picture('a'), note('b')).groupByLeadId.size).toBe(0)
    const framed = { ...note('b'), frame: { frameId: 'f', kind: 'note' } }
    expect(groupsOf(picture('a', { besideNext: 'left' }), framed).groupByLeadId.size).toBe(0)
    expect(groupsOf(note('b'), picture('a', { besideNext: 'left' })).groupByLeadId.size).toBe(0)
  })

  it('groups two or more sentence diagrams in a row, each with the picture above it', () => {
    const run = groupsOf(picture('p1'), diagram('t1'), picture('p2'), diagram('t2'), note('n'), diagram('t3'))
    expect(run.groupByLeadId.get('p1')!.cells.map((cell) => cell.map((b) => b.blockId))).toEqual([['p1', 't1'], ['p2', 't2']])
    expect(run.groupByLeadId.has('t3')).toBe(false)
  })

  it('draws every block once, in reading order, with the declared picture width', async () => {
    const el = await draw('advanced', [picture('a', { besideNext: 'left', widthPercent: 35 }), note('b'), note('c')])
    expect(all(el, '[data-block]').map((n) => n.getAttribute('data-block'))).toEqual(['a', 'b', 'c'])
    const group = el.querySelector<HTMLElement>('[data-kgiu-page-group="beside-left"]')!
    expect(all(group, '[data-block]')).toHaveLength(2)
    expect(group.style.getPropertyValue('--kgiu-beside-pic')).toBe('35%')
  })
})

describe('newspaper frames', () => {
  it('puts the clipping, not the sentence to fill in, inside the frame', async () => {
    const el = await draw('advanced', [fill('item-news', { items: [{ itemId: 'q1', prompt: '산이 높다고 한다.', segments: [text('산이 '), blank('k1')] }] })])
    const frame = el.querySelector('[data-kgiu-news="item"]')!
    expect(words(frame)).toContain('산이 높다고 한다.')
    expect(frame.querySelector('input, textarea')).toBeNull()
    expect(frame.querySelector('[data-news-masthead]')!.getAttribute('aria-hidden')).toBe('true')
    expect(words(frame.querySelector('[data-news-masthead]'))).toBe('')
  })

  it('draws the word bank as headlines', async () => {
    const el = await draw('advanced', [fill('headlines', { wordBank: ['산불', '큰비'], items: [{ itemId: 'q1', segments: [blank('k1')] }] })])
    expect(all(el, '[data-kgiu-news="headlines"] [data-word]').map(words)).toEqual(['산불', '큰비'])
  })
})

describe('notes and labels', () => {
  it('draws a light bulb for ✎ and keeps the other signs as text', async () => {
    const el = await draw('intermediate', [note('a', { marker: '✎' }), note('b', { marker: ':' }), note('c', { marker: '2' })])
    const marks = all(el, '[data-marker-kind]')
    expect(marks.map((m) => m.getAttribute('data-marker-kind'))).toEqual(['bulb', 'colon', 'number'])
    expect([marks[0]!.querySelector('svg')?.getAttribute('aria-hidden'), words(marks[0]), words(marks[1])]).toEqual(['true', '', ':'])
  })

  const labels = (extra: Record<string, unknown>, appearance = 'overlay') => ({
    blockId: 'dia',
    kind: 'labeled-diagram',
    appearance,
    payload: { assetId: 'dia', alt: '때', labelStyle: 'plain', hotspots: [{ itemId: 's1', label: '아까', x: 20, y: 50 }, { itemId: 's2', label: '지금', x: 60, y: 50 }], ...extra },
  })

  it('prints the translation under a label only when declared', async () => {
    const translations = { 'item:s1': 'before', 'item:s2': '지금' }
    const el = await draw('beginner', [labels({ labelTranslation: 'below' })], translations)
    expect(all(el, '[data-pin-translation]').map((n) => [words(n), n.getAttribute('lang')])).toEqual([['before', 'en']])
    cleanup()
    expect((await draw('beginner', [labels({})], translations)).querySelector('[data-pin-translation]')).toBeNull()
  })

  it('draws labels on the picture for overlay-flow-arrow too', async () => {
    const el = await draw('beginner', [labels({}, 'overlay-flow-arrow')])
    expect(all(el, '[data-diagram-pin]').map((n) => words(n))).toEqual(['1아까', '2지금'])
  })

  it('gives the opening example its declared picture column', async () => {
    const el = await draw('beginner', [{ blockId: 'ex', kind: 'example-box', appearance: 'warmup', payload: { mediaWidthPercent: 40, lines: [{ lineId: 'l1', assetId: 'pic', alt: '산', text: '산이에요.' }] } }])
    expect(el.querySelector<HTMLElement>('[data-media-width="40"]')!.style.getPropertyValue('--kgiu-scene-pic')).toBe('40%')
  })
})

describe('a passage printed around its picture', () => {
  const block = (item: Record<string, unknown>) => [picture('pic', { widthPercent: 40 }), fill('picture-left', { materialBlockIds: ['pic'], items: [{ itemId: 'q1', ...item }] })]

  it('flows one passage around the picture and keeps turns of a talk in columns', async () => {
    const el = await draw('intermediate', block({ segments: [text('산에 갔다. '), blank('k1')] }))
    expect(el.querySelector('[data-picture-flow] [data-block="pic"]')).not.toBeNull()
    cleanup()
    const talk = await draw('intermediate', block({ lines: [{ lineId: 'l1', speaker: '가', segments: [text('산에 '), blank('k1')] }] }))
    expect(talk.querySelector('[data-picture-flow]')).toBeNull()
    expect(talk.querySelector('[data-picture-left] [data-block="pic"]')).not.toBeNull()
  })
})

describe('signs and phrases of a table', () => {
  const mark = (rows: string[][], spans?: { colSpan?: number }[][], hasRowHead = false, centre = true) => {
    const { container } = render(<>{markSignAndPhraseCells(rows, rows, spans, hasRowHead, centre).map((row, i) => <p key={i}>{row}</p>)}</>)
    return all(container, 'p').map((p) => all(p, 'div').map((d) => [words(d), d.getAttribute('data-cell-sign'), d.hasAttribute('data-cell-phrase')]))
  }

  it('names a cell that opens with a sign alone', () => {
    expect(mark([['○', '×\n(산)', '→', '→ 산에 가요']])).toEqual([[['○', 'ring', true], ['× (산)', 'cross', true], ['→', 'arrow', true], ['→ 산에 가요', null, true]]])
  })

  it('centres a row of short phrases, not a row with a long sentence, a list or its row head', () => {
    const long = '산에 올라가면 바다가 아주 잘 보이고 바람도 시원해요'
    expect(mark([['산', long], ['산', '• 강'], ['산', '강']], undefined, true)).toEqual([[], [], [['강', null, true]]])
    expect(mark([['산', long]], [[{}, { colSpan: 2 }]])).toEqual([[[long, null, true]]])
    expect(mark([['산에 가요. (○)', '강에 가요. (×)']])).toEqual([[]])
    expect(mark([['산', '→']], undefined, false, false)).toEqual([[['→', 'arrow', false]]])
  })
})

describe('the dash of a grammar form', () => {
  it('stays with the syllable after it when a narrow cell breaks the form', async () => {
    const el = await draw('beginner', [note('n', { body: '산 –(으)ㄹ까요, –아요' })])
    expect(all(el, '[data-grammar-form]').map((n) => [words(n), words(n.querySelector('[data-form-head]'))])).toEqual([['–(으)ㄹ까요', '–(으)ㄹ'], ['–아요', '–아']])
  })
})

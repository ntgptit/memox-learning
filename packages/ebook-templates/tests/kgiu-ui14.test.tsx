import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fallbackReadingKit, readingKitFor } from '../src/core/kit/reading/index.tsx'
import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(extra: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u14', chapterId: 'ch-u14', revisionId: 'rev-u14' },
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
    ...extra,
  }
}

async function draw(level: string, block: unknown, host = makeHost(), { mode = 'crafted', pageKind }: { mode?: 'crafted' | 'reading'; pageKind?: string } = {}) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', pageKind, blocks: [block as EbookBlock] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={host} volume={volume!} mode={mode} />).container
}

const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)]
const text = (value: string) => ({ kind: 'text', text: value })
const blank = (blankId: string) => ({ kind: 'blank', blankId, acceptedAnswers: ['바다'] })
const fill = (items: Record<string, unknown>[], payload: Record<string, unknown> = { prompt: '쓰세요.' }) => ({
  blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1,
  payload: { ...payload, items: items.map((item, idx) => ({ itemId: `q${String(idx + 1)}`, segments: [text('산과 '), blank(`b${String(idx)}`)], ...item })) },
})
const toggles = (root: Element) => all(root, 'button').filter((b) => /translation/i.test(b.textContent ?? ''))

describe('what a book keeps in reading mode', () => {
  it('carries its translation, table and picture strategies to the reading kit', async () => {
    const volume = (await loadVolumeDefinition('korean-grammar-in-use/beginner'))!
    const kit = readingKitFor(volume.kit)
    expect(kit.strategies.translations).toBe(volume.kit.strategies.translations)
    expect(kit.strategies.wideTables).toBe(volume.kit.strategies.wideTables)
    expect(kit.strategies.itemPictures).toBe(volume.kit.strategies.itemPictures)
    expect(kit.coreKit.PageFrame).toBe(fallbackReadingKit.coreKit.PageFrame)
  })

  it('is the plain reading kit for a book that asks for nothing', () => {
    expect(readingKitFor(undefined)).toBe(fallbackReadingKit)
    expect(readingKitFor(fallbackReadingKit)).toBe(fallbackReadingKit)
  })

  it('draws the picture of an item large enough to answer from', async () => {
    const match = {
      blockId: 'm', kind: 'exercise-match', exerciseVersion: 1,
      payload: {
        prompt: '연결하세요.',
        leftItems: [{ itemId: 'l1', label: '숨김', labelHidden: true, assetId: 'pic-1' }],
        rightOptions: [{ optionId: 'r1', label: '산' }],
        pairs: [{ itemId: 'l1', optionId: 'r1' }],
      },
    }
    const el = await draw('beginner', match, makeHost(), { mode: 'reading' })
    expect(el.querySelector('img')!.classList.contains('eb-item-picture')).toBe(true)
  })

  it('leaves out a translation that repeats the printed text', async () => {
    const block = { blockId: 'h', kind: 'section-heading', payload: { title: 'Seoul' } }
    const host = makeHost({ translations: { 'title:h': 'Seoul' } })
    const el = await draw('beginner', block, host, { mode: 'reading' })
    expect(el.textContent!.match(/Seoul/g)).toHaveLength(1)
  })
})

describe('translations of sentences with blanks', () => {
  it('puts the translation of a sentence under it', async () => {
    const host = makeHost({ translations: { 'item:q1': 'The mountain and the {{blank}}' } })
    for (const mode of ['crafted', 'reading'] as const) {
      const el = await draw('intermediate', fill([{}]), host, { mode })
      if (mode === 'crafted') {
        expect(el.querySelector('[data-sentence-translation]')).toBeNull()
        fireEvent.click(toggles(el)[0]!)
      }
      expect(el.querySelector('[data-sentence-translation]')!.textContent).toContain('The mountain and the')
      cleanup()
    }
  })

  it('gives every blank of a translation its brackets', async () => {
    const translated = makeHost({ translations: { 'item:q1': 'There are ({{blank}}) hills, ({{blank}}) rivers and ({{blank}}).' } })
    const el = await draw('intermediate', fill([{}]), translated)
    fireEvent.click(toggles(el)[0]!)
    const shown = el.querySelector('[data-sentence-translation]')!
    expect(all(shown, '[data-inline-blank-wrap]').map((n) => n.textContent)).toEqual(['(\u00A0)', '(\u00A0)', '(\u00A0).'])
    expect(all(shown, '[data-inline-blank-bare]')).toHaveLength(0)
    expect(shown.textContent!.replace(/\u00A0/g, '_')).toBe('There are (_) hills, (_) rivers and (_).')
  })

  it('has no button when every translation is only blanks and marks', async () => {
    const el = await draw('intermediate', fill([{}, {}]), makeHost({ translations: { 'item:q1': '({{blank}}).', 'item:q2': '{{blank}}, {{blank:2}}!' } }))
    expect(toggles(el)).toHaveLength(0)
    expect(all(el, '[data-sentence-translation]')).toHaveLength(0)
  })

  it('keeps the button of an exercise that prints no prompt', async () => {
    const el = await draw('intermediate', fill([{}], {}), makeHost({ translations: { 'item:q1': 'The mountain' } }))
    expect(toggles(el)).toHaveLength(1)
  })
})

describe('lines before the answer line of a chapter test', () => {
  const lines = [
    { lineId: 'a', speaker: '가', segments: [text('산에 가요?')] },
    { lineId: 'b', speaker: '나', segments: [text('네, 가요.')] },
    { lineId: 'c', segments: [text('( ①②③④ → '), blank('b9'), text(' )')] },
  ]

  it('stand on the band of the question, the answer line stays outside', async () => {
    const el = await draw('advanced', fill([{ segments: undefined, lines }]), makeHost(), { pageKind: 'chapter-test' })
    const band = el.querySelector('.kgiu-choice-stem')!
    expect(band.textContent).toContain('산에 가요?')
    expect(band.textContent).toContain('네, 가요.')
    expect(band.textContent).not.toContain('①②③④')
    expect(band.querySelector('input')).toBeNull()
    expect(el.querySelector('input')).not.toBeNull()
  })

  it('have no band on another page', async () => {
    const el = await draw('advanced', fill([{ segments: undefined, lines }]), makeHost(), { pageKind: 'exercise' })
    expect(el.querySelector('.kgiu-choice-stem')).toBeNull()
  })
})

describe('shapes the drawing follows', () => {
  it('marks a picture as tall by its own ratio', async () => {
    const block = {
      blockId: 'ex', kind: 'example-box',
      payload: {
        lines: ['tall', 'square'].map((id) => ({ lineId: `${id}-1`, text: '산', assetId: id })),
      },
    }
    const meta: Record<string, { width: number; height: number }> = { tall: { width: 300, height: 600 }, square: { width: 600, height: 600 } }
    const el = await draw('beginner', block, makeHost({ resolveMediaMeta: (id: string) => meta[id] } as unknown as Partial<EbookRuntimeHost>))
    expect(all(el, '[data-media-shape="tall"]').map((n) => n.getAttribute('data-media-slot'))).toEqual(['tall'])
  })

  it('holds the first column by its real place, not by the first cell of the row', async () => {
    const table = {
      blockId: 't', kind: 'cue-table',
      payload: {
        headers: ['', 'A', 'B'],
        rows: [
          { lineId: 'r1', cells: [{ text: '산', rowSpan: 2 }, '1', '2'], rowHeader: true },
          { lineId: 'r2', cells: ['3', '4'] },
        ],
      },
    }
    const el = await draw('intermediate', table)
    const held = all(el, 'tbody [data-sticky-col="true"]')
    expect(held.map((cell) => cell.textContent)).toEqual(['산'])
  })
})

describe('text that must keep its width on a phone', () => {
  it('stands the mark of the right option under its text, not beside it', async () => {
    const block = {
      blockId: 'pick', kind: 'exercise-choice', exerciseVersion: 1,
      payload: {
        prompt: '고르세요.',
        items: [{ itemId: 'q1', options: [{ optionId: 'o1', label: '바다에 가요' }, { optionId: 'o2', label: '산에 가요' }], correctOptionIds: ['o2'] }],
      },
    }
    const answers = { 'pick:q1': { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1, checked: true } }
    const el = await draw('intermediate', block, makeHost({ answers } as unknown as Partial<EbookRuntimeHost>))
    fireEvent.click(el.querySelector('[data-action="reveal-answers"] button')!)
    const mark = el.querySelector('[data-choice-option="o2"] [data-revealed-correct]')!
    const line = mark.parentElement!
    expect(line.querySelector('[data-choice-option-text]')?.textContent).toBe('산에 가요')
    expect(line.className).toMatch(/(^| )flex-col( |$)/)
    expect(line.className).toContain('sm:flex-row')
  })

  it('lets a name in a picture legend break after a slash only', async () => {
    const block = {
      blockId: 'pic', kind: 'labeled-diagram',
      payload: { assetId: 'pic', alt: '가족', hotspots: [{ itemId: 'h1', label: '동생', vocabId: 'v1', x: 20, y: 20 }] },
    }
    const el = await draw('beginner', block, makeHost({ translations: { 'vocab:v1': 'little sister/brother' } }))
    const name = all(el, '[data-picture-legend] [lang]').find((n) => n.textContent === 'little sister/brother')!
    expect(name.innerHTML).toBe('little sister/<wbr>brother')
  })
})

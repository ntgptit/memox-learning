import { cleanup, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { KGIU_SECTION_HEADING_APPEARANCES } from '../src/series/korean-grammar-in-use/supported-appearances.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { parseCssRules } from './architecture-guard-css.ts'

afterEach(cleanup)

const LOOKS = ['reference-title', 'reference-unit', 'reference-item', 'reference-more', 'reference-compare'] as const

function makeHost(translations: Record<string, string>): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-ref', chapterId: 'ch-ref', revisionId: 'rev-ref' },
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
    translationLang: 'vi',
    translations,
  }
}

const heading = (blockId: string, appearance: string, title: string, extra: Record<string, unknown> = {}, frame?: Record<string, unknown>) =>
  ({ kind: 'section-heading', blockId, appearance, payload: { title, level: 3, ...extra }, ...(frame ? { frame } : {}) }) as unknown as EbookBlock

const note = (blockId: string, body: string, extra: Record<string, unknown> = {}, frame?: Record<string, unknown>) =>
  ({ kind: 'page-note', blockId, appearance: 'prose', payload: { tone: 'info', body, ...extra }, ...(frame ? { frame } : {}) }) as unknown as EbookBlock

async function draw(blocks: EbookBlock[], pageKind = 'lesson', mode: 'crafted' | 'reading' = 'crafted') {
  const volume = (await loadVolumeDefinition('korean-grammar-in-use/beginner'))!
  const document = {
    schemaVersion: 1,
    templateKey: 'korean-grammar-in-use/beginner',
    pages: [{ pageId: 'p1', pageLabel: '12', pageKind, blocks }],
  } as unknown as EbookChapterDocument
  const translations = { 'block:h1': 'Danh từ', 'note:n1': 'Dùng với danh từ.' }
  return render(<EbookChapterRenderer document={document} host={makeHost(translations)} volume={volume} mode={mode} />).container
}

describe('reference pages of the beginner book', () => {
  it('lists every heading of the pages as a drawn appearance', () => {
    for (const look of LOOKS) expect(KGIU_SECTION_HEADING_APPEARANCES).toContain(look)
  })

  it('draws the unit label, the round lesson number and the plain numbered point', async () => {
    const root = await draw([
      heading('h1', 'reference-unit', '명사', { badge: 'Unit 1.', level: 2 }),
      heading('h2', 'reference-item', 'N하고', { badge: '01' }),
      heading('h3', 'reference-item', '문장', { badge: '1.' }),
      heading('h4', 'reference-item', '〈숫자〉'),
    ])
    const unit = root.querySelector('[data-kgiu-heading="reference-unit"]')!
    expect(unit.querySelector('h2')!.textContent).toBe('Unit 1. 명사')
    expect(unit.querySelector('[lang="vi"]')!.textContent).toBe('Danh từ')
    const items = [...root.querySelectorAll('[data-kgiu-heading="reference-item"]')]
    expect(items.map((n) => n.querySelector('h3')!.textContent)).toEqual(['01 N하고', '1. 문장', '〈숫자〉'])
    expect(items.map((n) => n.querySelector('[data-kgiu-ref-badge]')?.getAttribute('data-kgiu-ref-badge') ?? null)).toEqual(['round', 'plain', null])
  })

  it('draws the label of a remark and of a comparison with the dotted line that runs to the column edge', async () => {
    const more = { frameId: 'f1', kind: 'note' }
    const compare = { frameId: 'f2', kind: 'compare' }
    const root = await draw([
      heading('h1', 'reference-item', 'N하고', { badge: '01' }),
      heading('h2', 'reference-more', 'Check It Out!', {}, more),
      note('n1', '명사와 쓴다.', { marker: '①' }, more),
      heading('h3', 'reference-compare', "What's the Difference?", {}, compare),
      note('n2', '차이가 있다.', { marker: '•' }, compare),
    ])
    for (const [look, kind] of [['reference-more', 'note'], ['reference-compare', 'compare']] as const) {
      const label = root.querySelector(`[data-frame-kind="${kind}"] [data-kgiu-heading="${look}"]`)!
      expect(label.querySelector('h3 [lang]')!.getAttribute('lang')).toBe('en')
      expect(label.querySelector('[data-kgiu-ref-rule]')!.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('draws the reference title on the page that opens the chapter', async () => {
    const blocks = [heading('h1', 'tab', 'Reference', { level: 2 }), heading('h2', 'reference-title', '개요', { level: 2 })]
    const root = await draw(blocks, 'chapter-opener')
    expect(root.querySelector('[data-kgiu-heading="reference-title"] h2')!.textContent).toBe('개요')
    expect(root.querySelector('.kgiu-beg-opener-sheet')).not.toBeNull()
  })

  it('sets the columns, and the plain opener, only on pages that carry a reference heading', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../src/series/korean-grammar-in-use/styles/reference-pages.css'), 'utf8')
    const rules = parseCssRules(css)
    expect(rules.length).toBeGreaterThan(10)
    for (const { selector } of rules) {
      expect(selector).toContain('[data-ebook-root][data-book="korean-grammar-in-use/beginner"]')
      expect(selector).toMatch(/\[data-kgiu-heading\^?="reference-|kgiu-beg-ref-/)
    }
    expect(rules.filter((rule) => rule.props.some((d) => d.prop === 'column-count'))).toHaveLength(1)
  })

  it('lets a page in reading mode break a string that is longer than the line', async () => {
    const root = await draw([note('n1', 'one/two/three/four/five/six/seven+EIGHT')], 'lesson', 'reading')
    expect(root.querySelector('[data-ebook-mode="reading"] section.break-words aside')!.textContent).toContain('seven+EIGHT')
  })
})

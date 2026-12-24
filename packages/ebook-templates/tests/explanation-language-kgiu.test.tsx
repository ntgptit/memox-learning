import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { EbookChapterRenderer } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookBlock, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { makeExplanationHost } from './support/explanation-host.tsx'

afterEach(cleanup)

const BLOCKS: EbookBlock[] = [
  { blockId: 'open', kind: 'section-heading', payload: { title: 'Tenses', level: 1, badge: 'Unit 1' } },
  { blockId: 'ko', kind: 'section-heading', payload: { title: '시제', level: 2 } },
  { blockId: 'talk', kind: 'section-heading', appearance: 'label-talk', payload: { title: 'Let us talk', level: 3 } },
  { blockId: 'note', kind: 'page-note', payload: { tone: 'info', body: 'Use this form for the past.' } },
  { blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1, payload: { prompt: '1. Fill in the blanks.', items: [{ itemId: 'f1', segments: [{ kind: 'text', text: '학교' }, { kind: 'blank', blankId: 'b1', acceptedAnswers: ['에'] }] }] } },
  {
    blockId: 'table',
    kind: 'cue-table',
    payload: {
      headers: ['Base Form', '한국어'],
      headerCells: [{ cellId: 'h1', text: 'Base Form' }, { text: '한국어' }],
      rows: [{ lineId: 'r1', cells: [{ cellId: 'c1', text: '' }, { cellId: 'c2', text: '가다' }] }],
    },
  },
]
const KEYS = ['badge:open', 'block:open', 'block:talk', 'note:note', 'prompt:fill', 'cell:table:h1', 'cell:table:c1']
const EN = { 'cell:table:c1': 'to go', 'block:ko': 'Tense' }
const VI = {
  'badge:open': 'Bài 1',
  'block:open': 'Thì',
  'block:ko': 'Thì (tiếng Hàn)',
  'block:talk': 'Cùng nói',
  'note:note': 'Dùng dạng này cho quá khứ.',
  'prompt:fill': '1. Điền vào chỗ trống.',
  'cell:table:h1': 'Dạng gốc',
  'cell:table:c1': 'đi',
}
const DOCUMENT: EbookChapterDocument = ebookChapterDocumentSchema.parse({
  schemaVersion: 1,
  templateKey: 'korean-grammar-in-use/beginner',
  chapterAccent: 'primary',
  explanation: { language: 'en', keys: KEYS },
  pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'content', blocks: BLOCKS }],
})

async function draw(lang: 'en' | 'vi') {
  const volume = await loadVolumeDefinition('korean-grammar-in-use/beginner')
  const sourceTranslations = { en: EN, vi: VI }
  const host = makeExplanationHost({ translationLang: lang, translations: sourceTranslations[lang], sourceTranslations })
  return render(<EbookChapterRenderer document={DOCUMENT} host={host} volume={volume} mode="crafted" activePageId={null} />).container
}

/** Language a screen reader uses for the element that holds exactly this text. */
function languageOf(root: HTMLElement, text: string): string | undefined {
  const holder = [...root.querySelectorAll('*')].findLast((node) => node.textContent?.trim() === text)
  return holder?.closest('[lang]')?.getAttribute('lang') ?? undefined
}

describe('KGIU draws explanations in the language the reader picks', () => {
  it('names Vietnamese on every explanation when Vietnamese is picked', async () => {
    const root = await draw('vi')
    for (const text of ['Thì', 'Cùng nói', 'Dùng dạng này cho quá khứ.', 'Dạng gốc', 'đi']) expect([text, languageOf(root, text)]).toEqual([text, 'vi'])
    for (const text of ['Tenses', 'Unit', 'Let us talk', 'Use this form for the past.', 'Fill in the blanks.', 'Base Form', 'to go']) expect(root.textContent).not.toContain(text)
    expect(root.textContent).toContain('Điền vào chỗ trống.')
    expect(languageOf(root, '시제')).toBe('ko')
  })

  it('names English on every explanation when English is picked', async () => {
    const root = await draw('en')
    for (const text of ['Tenses', 'Let us talk', 'Use this form for the past.', 'Base Form', 'to go']) expect([text, languageOf(root, text)]).toEqual([text, 'en'])
    expect(root.textContent).not.toMatch(/Bài 1|Cùng nói|Dạng gốc/)
  })

  it('splits a translated unit badge into its word and its number', async () => {
    expect((await draw('vi')).querySelector('.kgiu-beg-unit-num')?.textContent).toBe('1.')
  })
})

describe('KGIU source', () => {
  const src = resolve(__dirname, '../src')
  const files = ['series/korean-grammar-in-use', 'volumes/korean-grammar-in-use'].flatMap((dir) =>
    readdirSync(join(src, dir), { recursive: true, encoding: 'utf8' }).map((name) => join(src, dir, name)),
  )

  it('never guesses the language of a text by its letters', () => {
    const guess = /\[가-힣[^\]]*\]\/[a-z]*\.test\([^)]*\)[^\n]*(?:'en'|undefined)|lang=\{[^}]*\/\.test\(/
    expect(files.filter((file) => file.endsWith('.tsx') && guess.test(readFileSync(file, 'utf8')))).toEqual([])
  })

  it('styles a translation by its role, so a new language needs no CSS', () => {
    const named = files
      .filter((file) => file.endsWith('.css'))
      .flatMap((file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n'))
      .map((line) => line.replaceAll(':not([lang="en"])', ''))
      .filter((line) => /\[lang="(?!ko")/.test(line) && !line.includes('data-kgiu-hide-en'))
    expect(named).toEqual([])
  })

  it('gives every handwritten heading a font that has the letters of other languages', () => {
    const css = files.filter((file) => file.endsWith('.css')).map((file) => readFileSync(file, 'utf8')).join('\n')
    const KOREAN_ANSWER = '.eb-given-answer'
    const labels = [...css.matchAll(/(\.[\w-]+)\s*\{[^}]*font-family: var\(--kgiu-hand\)/g)].map((match) => match[1]).filter((label) => label !== KOREAN_ANSWER)
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.filter((label) => !css.includes(`${label}[lang]:not([lang="en"]):not([lang="ko"])`))).toEqual([])
  })

  it('gives every table that scrolls on a phone a smallest column width: Vietnamese words are short and would squash a column to one word a line', () => {
    const css = readFileSync(join(src, 'series/korean-grammar-in-use/styles/responsive.css'), 'utf8')
    const widths = [...css.matchAll(/([^{}]*)\{\s*min-width: ([\d.]+)rem;\s*\}/g)]
    for (const table of ['default', 'forms', 'voice', 'irregular-table', 'rule']) {
      expect(widths.some(([, selectors]) => selectors?.includes(`[data-kgiu-table="${table}"]`)), table).toBe(true)
    }
  })
})

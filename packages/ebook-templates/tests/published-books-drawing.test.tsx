import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'

/**
 * The drawing of books already published is the default of the Core.
 * A series that wants another drawing turns it on in its own kit.
 */
afterEach(cleanup)

const LONG_ANSWER = '가나다라마바사 아자차카타파하 가나다라마바사 아자차카타파하'
const answered = (value: string): EbookAnswerState => ({ value: { kind: 'text', value }, exerciseVersion: 1 })

function makeHost(answers: Record<string, EbookAnswerState> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-pub', chapterId: 'ch-pub', revisionId: 'rev-pub' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaDisabled }) => (
        <button type="button" onClick={onClick} disabled={disabled} aria-disabled={ariaDisabled || undefined}>
          {children}
        </button>
      ),
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: () => null,
    answers,
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'vi',
    translations: { 'line:same': 'KTX' },
  }
}

const blocks = [
  { blockId: 'note', kind: 'page-note', payload: { body: '★ 산에 –다고 해요.' } },
  {
    blockId: 'fill',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      prompt: '쓰세요.',
      items: [
        {
          itemId: 'q1',
          segments: [
            { kind: 'text', text: '바다에\n가요. ' },
            { kind: 'blank', blankId: 'k1', acceptedAnswers: [LONG_ANSWER] },
            { kind: 'text', text: ' 그리고 ' },
            { kind: 'blank', blankId: 'k2', acceptedAnswers: ['물'] },
          ],
        },
        { itemId: 'q2', prompt: '산', acceptedAnswers: [LONG_ANSWER] },
      ],
    },
  },
  {
    blockId: 'pick',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      prompt: '고르세요.',
      items: [
        {
          itemId: 'q3',
          segments: [
            { kind: 'text', text: '산' },
            { kind: 'choice', choiceId: 'c1', options: [{ optionId: 'a', label: '은' }, { optionId: 'b', label: '는' }], correctOptionId: 'a' },
          ],
        },
      ],
    },
  },
  {
    blockId: 'paper',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: { prompt: '읽으세요.', surface: 'notebook', items: [{ itemId: 'q4', kind: 'context', segments: [{ kind: 'text', text: '산입니다.' }] }] },
  },
  {
    blockId: 'group',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      prompt: '보세요.',
      groups: [
        {
          groupId: 'g1',
          assetId: 'lost-picture',
          alt: '산 그림',
          items: [{ itemId: 'q5', options: [{ optionId: 'a', label: '산' }, { optionId: 'b', label: '강' }], correctOptionIds: ['a'] }],
        },
      ],
    },
  },
  { blockId: 'passage', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'same', text: 'KTX' }] } },
  { blockId: 'table', kind: 'cue-table', payload: { caption: '산과 바다', headers: ['산', '바다'], rows: [{ lineId: 'r1', cells: ['높다', '깊다'] }] } },
]

async function draw(templateKey: string, drawing: 'crafted' | 'reading', answers?: Record<string, EbookAnswerState>) {
  const volume = await loadVolumeDefinition(templateKey)
  const document = { schemaVersion: 1, templateKey, pages: [{ pageId: 'p1', pageLabel: '1', blocks }] } as unknown as EbookChapterDocument
  const { container } = render(<EbookChapterRenderer document={document} host={makeHost(answers)} volume={volume} mode={drawing} />)
  return container.querySelector('[data-ebook-root]') as HTMLElement
}

const blankWidths = (root: Element) => [...root.querySelectorAll<HTMLInputElement>('input[data-ebook-blank]')].map((el) => el.style.width)
const checkButtons = (root: Element) => [...root.querySelectorAll('button')].filter((b) => b.textContent === formatDefaultEbookMessage('ebook.exercise.check'))
const isKgiu = (key: string) => key.startsWith('korean-grammar-in-use/')
const keys = listRegisteredVolumes().map((manifest) => manifest.templateKey)
const publishedKeys = keys.filter((key) => !isKgiu(key))
/** Book 4 is drawn by a kit of its own (book4-print-kit.test.tsx). */
const seriesKeys = publishedKeys.filter((key) => key !== 'korean-general/book-4')
const defaultDrawings = [...seriesKeys.map((key) => [key, 'crafted'] as const), ...keys.map((key) => [key, 'reading'] as const)]

describe('drawing of published books', () => {
  it('covers the six Korean General books and TOPIK', () => {
    expect(publishedKeys).toHaveLength(7)
  })

  it.each(defaultDrawings)('%s, %s: blanks keep one width whatever the answer, and grow only with the text typed', async (key, drawing) => {
    expect(blankWidths(await draw(key, drawing))).toEqual(['7ch', '7ch', ''])
    cleanup()
    const typed = await draw(key, drawing, { 'fill:k1': answered(LONG_ANSWER), 'fill:k2': answered('가나다라마') })
    expect(blankWidths(typed)).toEqual(['26ch', '8ch', ''])
    for (const slot of typed.querySelectorAll('[data-fill-blank]')) expect(slot.className).not.toContain('max-w')
  })

  it.each(defaultDrawings)('%s, %s: only a grammar ending is kept whole — star, line break and root language stay plain', async (key, drawing) => {
    const root = await draw(key, drawing)
    expect(root.hasAttribute('lang')).toBe(false)
    expect(root.querySelector('sup, [data-grammar-form], [data-segment-break]')).toBeNull()
    const runs = [...root.querySelectorAll('*')].filter((el) => el.childElementCount === 0).map((el) => el.textContent)
    expect(runs).not.toContain('★')
    const ending = [...root.querySelectorAll('.whitespace-nowrap')].filter((el) => el.textContent === '–다고')
    expect(ending.map((el) => el.parentElement!.textContent)).toContain('★ 산에 –다고 해요.')
    expect(runs).toContain('바다에\n가요. ')
  })

  it.each(defaultDrawings)('%s, %s: the idle check button follows the grading of the book, disabled for the published books, and choices carry no mark', async (key, drawing) => {
    const root = await draw(key, drawing)
    const idle = checkButtons(root)
    expect(idle).toHaveLength(3)
    for (const button of idle) expect([button.disabled, button.hasAttribute('aria-disabled')]).toEqual(isKgiu(key) ? [false, true] : [true, false])
    expect(root.querySelector('.eb-fill-choice-opt')).toBeNull()
  })

  it.each(defaultDrawings)('%s, %s: no paper around a fill exercise, an empty box for a lost picture, a repeated translation only where the book does not hide it', async (key, drawing) => {
    const root = await draw(key, drawing)
    expect(root.querySelector('[data-block="paper"] [data-fill-surface]')!.className).toBe('flex flex-col gap-3')
    const lost = root.querySelector('[data-group-stimulus] .eb-image-placeholder')!
    expect([lost.textContent, lost.className]).toEqual(['', 'eb-image-placeholder h-24 w-full rounded-lg'])
    expect([...root.querySelectorAll('[data-paragraph="same"] p')].map((p) => p.textContent)).toEqual(isKgiu(key) ? ['KTX'] : ['KTX', 'KTX'])
  })

  it.each(keys)('%s, reading: a table title without a badge has nothing beside it', async (key) => {
    const caption = (await draw(key, 'reading')).querySelector('caption')!
    expect(caption.firstElementChild!.childElementCount).toBe(1)
  })
})

describe('wide tables', () => {
  it.each(publishedKeys.flatMap((key) => [[key, 'crafted'], [key, 'reading']] as const))('%s, %s: nothing is held while they scroll', async (key, drawing) => {
    expect((await draw(key, drawing)).hasAttribute('data-wide-tables')).toBe(false)
  })

  it.each(keys.filter(isKgiu).flatMap((key) => [[key, 'crafted'], [key, 'reading']] as const))('%s, %s: the first column is held and the hidden side is marked', async (key, drawing) => {
    const root = await draw(key, drawing)
    expect(root.dataset['wideTables']).toBe('hold-first-column')
    expect(root.querySelector('[data-block="table"] table')!.classList).toContain('eb-cue-table-sticky')
    expect(root.querySelector('[data-block="table"] .eb-cue-table-scroll')).not.toBeNull()
  })

  it('the Core holds columns only for books that ask for it', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../src/core/styles/primitives.css'), 'utf8')
    const rules = css.split('}').filter((rule) => /eb-cue-table-(?:sticky|scroll)/.test(rule))
    expect(rules.filter((rule) => rule.includes('position: sticky') || rule.includes('background-image'))).toHaveLength(2)
    for (const selector of rules.flatMap((rule) => rule.split('{').at(-2)!.split(/,\s*\n/)).filter((s) => /eb-cue-table-(?:sticky|scroll)/.test(s))) {
      expect(selector).toContain('[data-wide-tables="hold-first-column"]')
    }
  })
})

describe('the KGIU kit turns its own drawing on', () => {
  it.each(keys.filter(isKgiu))('%s', async (key) => {
    const root = await draw(key, 'crafted')
    expect(root.getAttribute('lang')).toBe('ko')
    expect(root.querySelector('sup')?.textContent).toBe('★')
    expect(root.querySelector('[data-grammar-form]')?.textContent).toBe('–다고')
    expect(blankWidths(root)[0]).not.toBe('7ch')
    expect(checkButtons(root)[0]!.getAttribute('aria-disabled')).toBe('true')
    expect(root.querySelector('.eb-fill-choice-opt')).not.toBeNull()
    expect(root.querySelector('[data-group-stimulus] .eb-image-placeholder')?.textContent).toBe('산 그림')
    expect(root.querySelectorAll('[data-paragraph="same"] p')).toHaveLength(1)
  })
})

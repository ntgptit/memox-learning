import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookAnswerState, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, findDuplicateItemIndexIssues, findUnexpectedLocalizedText, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { lookOf, sizesOf, widthsOf } from '../src/volumes/korean-general/book-4/kit/look.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { contrast, paletteModes, readVolumePalette } from './support/palette.ts'

/** Book 4 is drawn by a kit of its own, measured on the printed pages. */
afterEach(cleanup)

const BOOK = 'korean-general/book-4'
const typed = (value: string): EbookAnswerState => ({ value: { kind: 'text', value }, exerciseVersion: 1 })

function makeHost(over: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb', chapterId: 'ch', revisionId: 'rev' },
    sourceLang: 'ko',
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled }) => <button type="button" onClick={onClick} disabled={disabled}>{children}</button>,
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
    showTranslation: false,
    translationLang: 'vi',
    translations: {},
    ...over,
  }
}

const docOf = (blocks: readonly unknown[], pageKind: string): EbookChapterDocument =>
  ebookChapterDocumentSchema.parse({ schemaVersion: 1, templateKey: BOOK, pages: [{ pageId: 'p', pageOrder: 1, pageLabel: '17', pageKind, blocks }] })

async function draw(blocks: readonly unknown[], over: Partial<EbookRuntimeHost> = {}, pageKind = 'practice') {
  const volume = await loadVolumeDefinition(BOOK)
  return render(<EbookChapterRenderer document={docOf(blocks, pageKind)} host={makeHost(over)} volume={volume} mode="crafted" />)
}

describe('names of looks', () => {
  it('reads the height of the rows and the end of the printed line from the name', () => {
    expect(lookOf('low rows-60')).toEqual({ look: 'low', row: '60', ends: undefined })
    expect(lookOf('line-below ends-77')).toEqual({ look: 'line-below', row: undefined, ends: '77' })
    expect(lookOf('rows-41').look).toBe('rows')
    expect(lookOf(undefined).look).toBeUndefined()
  })

  it('reads printed sizes, and none from another name', () => {
    expect(sizesOf('photos-206x132-160x204', 'photos')).toHaveLength(2)
    expect(sizesOf('photos-206x132', 'pair')).toEqual([])
    expect(widthsOf('widths-196-189-134')).toBeDefined()
    expect(widthsOf('flip')).toBeUndefined()
  })
})

describe('colours', () => {
  it('leaves the contrast of the app only where the book prints white on its blue-grey bar', () => {
    for (const { name, dark, tokens } of paletteModes(readVolumePalette(BOOK), BOOK)) {
      const on = (ink: string, ground: string) => contrast(tokens[ink]!, tokens[ground]!)
      expect(on('--b4-strong', '--eb-paper'), name).toBeGreaterThanOrEqual(4.5)
      expect(on('--b4-strong', '--eb-surface-soft'), name).toBeGreaterThanOrEqual(4.5)
      expect(on('--b4-grey', '--eb-paper'), name).toBeGreaterThanOrEqual(4.5)
      expect(on('--b4-grey', '--eb-surface-soft'), name).toBeGreaterThanOrEqual(4.5)
      expect(on('--b4-title', '--eb-paper'), name).toBeGreaterThanOrEqual(3)
      expect(on('--b4-number', '--eb-paper'), name).toBeGreaterThanOrEqual(3)
      if (dark) expect(on('--b4-step-ink', '--eb-subbar'), name).toBeGreaterThanOrEqual(4.5)
      else expect([tokens['--b4-step-ink'], tokens['--eb-subbar']], name).toEqual(['#ffffff', '#b4c0c6'])
    }
  })
})

describe('blanks', () => {
  const fill = (answer: string) => ({
    blockId: 'fill',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: { prompt: '쓰세요.', items: [{ itemId: 'q', segments: [{ kind: 'text', text: '산에 ' }, { kind: 'blank', blankId: 'k', acceptedAnswers: [answer] }, { kind: 'text', text: ' 가요.' }] }] },
  })
  const width = (root: Element) => root.querySelector<HTMLInputElement>('input[data-ebook-blank]')!.style.width

  it('are as wide for a short answer as for a long one, and grow with the text typed', async () => {
    const short = width((await draw([fill('물')])).container)
    cleanup()
    const long = width((await draw([fill('가나다라마바사 아자차카타파하 가나다라마바사')])).container)
    expect(long).toBe(short)
    cleanup()
    const filled = width((await draw([fill('물')], { answers: { 'fill:k': typed('가나다라마바사 아자차카타파하 가나다라마바사') } })).container)
    expect(filled).not.toBe(short)
  })
})

describe('tables', () => {
  const table = { blockId: 't', kind: 'cue-table', payload: { caption: '산과 바다', headers: ['산', '바다'], rows: [{ lineId: 'r', cells: ['높다', { text: '\u2022 깊다\n\u2022 넓다', tone: 'hang' }] }] } }

  it('hang every point of a list behind its own dot and scroll in a named region', async () => {
    const { container } = await draw([table])
    expect([...container.querySelectorAll('.b4-hang')].map((line) => line.textContent)).toEqual(['\u2022 깊다', '\u2022 넓다'])
    expect(screen.getByRole('region', { name: '산과 바다' })).toHaveAttribute('tabindex', '0')
  })
})

describe('connecting columns', () => {
  const match = {
    blockId: 'm',
    kind: 'exercise-match',
    exerciseVersion: 1,
    payload: {
      prompt: '연결하세요.',
      leftItems: [{ itemId: 'a', label: '산', given: true }, { itemId: 'b', label: '물' }, { itemId: 'c', label: '불' }],
      rightOptions: [{ optionId: 'x', label: '높다' }, { optionId: 'y', label: '깊다' }, { optionId: 'z', label: '뜨겁다' }],
      pairs: [{ itemId: 'a', optionId: 'x' }, { itemId: 'b', optionId: 'y' }, { itemId: 'c', optionId: 'z' }],
    },
  }

  it('number what the learner connects, not the entry the book connects', async () => {
    const { container } = await draw([match])
    expect([...container.querySelectorAll('[data-column="1"] .b4-match-number')].map((sign) => sign.textContent)).toEqual(['', '(1)', '(2)'].filter(Boolean))
  })

  it('answer with one press on each side, from either side', async () => {
    const onAnswerChange = vi.fn()
    const { container } = await draw([match], { onAnswerChange })
    const [left, right] = [...container.querySelectorAll<HTMLElement>('.b4-match-column')]
    fireEvent.click(within(left!).getByRole('button', { name: /물/ }))
    fireEvent.click(within(right!).getByRole('button', { name: /깊다/ }))
    expect(JSON.stringify(onAnswerChange.mock.calls[0])).toContain('"y"')
    fireEvent.click(within(right!).getByRole('button', { name: /뜨겁다/ }))
    fireEvent.click(within(left!).getByRole('button', { name: /불/ }))
    expect(JSON.stringify(onAnswerChange.mock.calls[1])).toContain('"z"')
    expect(within(left!).getByRole('button', { name: /산/ })).toBeDisabled()
  })
})

describe('translations', () => {
  const gloss = { blockId: 'g', kind: 'glossary-box', payload: { title: '새 단어', entries: [{ vocabId: 'v', term: '문' }] } }

  it('stand under the tab of the word list only while they are on', async () => {
    const translations = { 'block:g': 'New words' }
    expect((await draw([gloss], { translations, showTranslation: true })).container).toHaveTextContent('New words')
    cleanup()
    expect((await draw([gloss], { translations })).container).not.toHaveTextContent('New words')
  })
})

describe('strip of an opener', () => {
  it('puts the pictures in the printed columns, in order', async () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ itemId: id, assetId: id, alt: `그림 ${id}` }))
    const { container } = await draw([{ blockId: 'i', kind: 'illustration-gallery', appearance: 'mosaic-1x31-1x35-2x34', payload: { items } }], {}, 'chapter-opener')
    const columns = [...container.querySelectorAll('.b4-strip-column')].map((column) => [...column.querySelectorAll('img')].map((img) => img.alt))
    expect(columns).toEqual([['그림 a'], ['그림 b'], ['그림 c', '그림 d']])
  })
})

describe('texts the book prints in Vietnamese', () => {
  const box = { blockId: 'b', kind: 'grammar-box', payload: { title: '피동사', pattern: '피동사', examples: [{ lineId: 'e', text: '문이 닫혀요.' }] } }
  const note = { blockId: 'n', kind: 'page-note', payload: { tone: 'tip', label: 'Chú thích' } }
  const explained = (keys: readonly string[], blocks: readonly unknown[]): EbookChapterDocument =>
    ebookChapterDocumentSchema.parse({ ...docOf(blocks, 'grammar'), explanation: { language: 'vi', keys } })

  it('puts the name on the first line of an explanation beside the title, once', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const translations = { 'explain:b': '**động từ bị động**\nLà loại động từ.', 'block:b': 'Động từ bị động' }
    const { container } = render(<EbookChapterRenderer document={explained(['explain:b'], [box])} host={makeHost({ translations, showTranslation: true })} volume={volume} mode="crafted" />)
    expect(container.querySelector('.b4-grammar-head')).toHaveTextContent(/^피동사động từ bị động$/)
    expect(container.querySelector('.b4-grammar-text')).toHaveTextContent(/^Là loại động từ\.$/)
  })

  it('allows the name of a note box only in a book that explains in Vietnamese', () => {
    expect(findUnexpectedLocalizedText(explained(['note:n'], [note]))).toEqual([])
    expect(findUnexpectedLocalizedText(docOf([note], 'grammar')).map((issue) => issue.text)).toEqual(['Chú thích'])
  })

  it('takes a printed number in a sentence for a double only where the app numbers the sentences', () => {
    const fill = (more: object) => docOf([{ blockId: 'f', kind: 'exercise-fill', exerciseVersion: 1, payload: { prompt: '쓰세요.', ...more, items: [{ itemId: 'q', segments: [{ kind: 'text', text: '① 산에 ' }, { kind: 'blank', blankId: 'k', acceptedAnswers: ['가요'] }] }] } }], 'practice')
    expect(findDuplicateItemIndexIssues(fill({ itemNumbers: 'none' }))).toEqual([])
    expect(findDuplicateItemIndexIssues(fill({}))).toHaveLength(1)
  })
})

describe('meaning of a row', () => {
  const rowOf = (width: number) => ({ blockId: 't', kind: 'cue-table', payload: { headers: Array<string>(width).fill(''), headerHidden: true, rows: [{ lineId: 'r', cells: Array<string>(width).fill('산') }] } })
  const on = (text: string) => ({ translations: { 'line:r': text }, showTranslation: true })

  it('stands under the row where the cells are narrow, and in the last cell elsewhere', async () => {
    expect((await draw([rowOf(5)], on('mountain'))).container.querySelector('.b4-row-note')).toHaveTextContent('mountain')
    cleanup()
    const { container } = await draw([rowOf(2)], on('mountain'))
    expect(container.querySelector('.b4-row-note')).toBeNull()
    expect(container.querySelector('tbody td:last-child')).toHaveTextContent('mountain')
  })

  it('is not drawn when it only repeats the row', async () => {
    expect((await draw([rowOf(2)], on('산, 산'))).container.querySelector('tbody .b4-tr')).toBeNull()
  })
})

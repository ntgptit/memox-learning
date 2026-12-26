import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { extendEbookKit } from '../src/core/kit/builder.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookBlockSchema, ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { koreanGeneralSeriesKit } from '../src/series/korean-general/kit.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

/** What book 4 prints and the Core could not hold before. Every field is optional: a book without it is drawn as before. */
afterEach(cleanup)

function makeHost(over: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb', chapterId: 'ch', revisionId: 'rev' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled }) => <button type="button" onClick={onClick} disabled={disabled}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: () => null,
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

const docOf = (blocks: readonly unknown[]): EbookChapterDocument =>
  ebookChapterDocumentSchema.parse({
    schemaVersion: 1,
    templateKey: 'korean-general/book-3',
    pages: [{ pageId: 'p', pageOrder: 1, pageLabel: '1', pageKind: 'page', blocks }],
  })

const word = (id: string, extra = {}) => ({ vocabId: id, term: `낱말${id}`, ...extra })

describe('vocabulary table', () => {
  const grid = { blockId: 'g', kind: 'vocab-grid', payload: { columns: 5, entries: [word('v1'), word('v2', { colSpan: 2 }), word('v3', { startsRow: true })] } }

  it('holds five columns, a wide cell and a word that starts a new row', () => {
    expect(ebookBlockSchema.safeParse(grid).success).toBe(true)
    expect(ebookBlockSchema.safeParse({ ...grid, payload: { ...grid.payload, columns: 6 } }).success).toBe(false)
  })

  it('refuses a cell wider than the table', () => {
    const wide = { ...grid, payload: { columns: 3, entries: [word('v1', { colSpan: 4 })] } }
    expect(ebookBlockSchema.safeParse(wide).success).toBe(false)
  })

  it('is drawn by the kit that has a drawing of its own', async () => {
    const seen = vi.fn((_props: object) => <p>own table</p>)
    const base = (await loadVolumeDefinition('korean-general/book-3'))!
    const kit = extendEbookKit(koreanGeneralSeriesKit, { optionalCapabilities: { VocabGrid: seen } })
    render(<EbookChapterRenderer document={docOf([grid])} host={makeHost({ translations: { 'vocab:v1': 'từ một' } })} volume={{ ...base, kit }} />)
    expect(screen.getByText('own table')).toBeInTheDocument()
    expect(seen.mock.calls[0]?.[0]).toMatchObject({ columns: 5, kind: 'vocab-grid', entries: [{ term: '낱말v1', meaning: 'từ một' }, { colSpan: 2 }, { startsRow: true }] })
  })
})

describe('grammar box', () => {
  const box = {
    blockId: 'g', kind: 'grammar-box',
    payload: { title: '-나 보다', pattern: 'V-나 보다', explanation: '', examples: [{ lineId: 'e1', text: '하나 봐요.' }, { lineId: 'd1', speaker: 'A', groupStart: true, text: '했나 봐요.' }] },
  }

  it('is drawn by the kit that has a drawing of its own, with the gap before a dialogue', async () => {
    const seen = vi.fn((_props: object) => <p>own grammar</p>)
    const base = (await loadVolumeDefinition('korean-general/book-3'))!
    const kit = extendEbookKit(koreanGeneralSeriesKit, { optionalCapabilities: { GrammarBox: seen } })
    render(<EbookChapterRenderer document={docOf([box])} host={makeHost()} volume={{ ...base, kit }} />)
    expect(screen.getByText('own grammar')).toBeInTheDocument()
    expect(seen.mock.calls[0]?.[0]).toMatchObject({ title: '-나 보다', pattern: 'V-나 보다', examples: [{ text: '하나 봐요.' }, { speaker: 'A', groupStart: true }] })
  })
})

describe('exercise table', () => {
  const table = (payload: object) => ({ blockId: 't', kind: 'exercise-table', exerciseVersion: 1, payload })

  it('keeps an empty corner cell and draws merged cells', () => {
    const { container } = render(
      <EbookChapterRenderer
        document={docOf([
          table({
            headers: ['', '장점', '단점'],
            rows: [
              { rowId: 'r1', cells: [{ kind: 'static', text: '유행', rowSpan: 2 }, { kind: 'input', itemId: 'i1' }, { kind: 'input', itemId: 'i2' }] },
              { rowId: 'r2', cells: [{ kind: 'input', itemId: 'i3', colSpan: 2 }] },
            ],
          }),
        ])}
        host={makeHost()}
      />,
    )
    expect(container.querySelector('thead td')).toHaveTextContent('')
    expect(container.querySelectorAll('thead th')).toHaveLength(2)
    expect(container.querySelector('td[rowspan="2"]')).toHaveTextContent('유행')
    expect(container.querySelector('td[colspan="2"] input')).toBeInTheDocument()
  })

  it('leaves out a header row the book does not print, and names the inputs after it', () => {
    const { container } = render(
      <EbookChapterRenderer
        document={docOf([table({ headers: ['질문', '메모'], headerHidden: true, rows: [{ rowId: 'r1', cells: [{ kind: 'static', text: '언제?' }, { kind: 'input', itemId: 'i1' }] }] })])}
        host={makeHost()}
      />,
    )
    expect(container.querySelector('thead tr')).toHaveClass('sr-only')
    expect(screen.getByRole('textbox', { name: /메모/ })).toBeInTheDocument()
  })

  it('refuses rows that do not fill the table once cells are merged', () => {
    const bad = table({ headers: ['가', '나'], rows: [{ rowId: 'r1', cells: [{ kind: 'static', text: 'ㄱ', colSpan: 3 }] }] })
    expect(ebookBlockSchema.safeParse(bad).success).toBe(false)
  })
})

describe('writing lines', () => {
  it('gives the writing area the number of lines the book prints', () => {
    const block = { blockId: 'w', kind: 'exercise-write', exerciseVersion: 1, payload: { surface: 'notebook', lines: 11, items: [{ itemId: 'w1' }] } }
    render(<EbookChapterRenderer document={docOf([block])} host={makeHost()} />)
    expect(screen.getByRole('textbox')).toHaveAttribute('rows', '11')
  })
})

describe('note label', () => {
  it('reaches the kit', async () => {
    const seen = vi.fn((_props: object) => <p>own note</p>)
    const base = (await loadVolumeDefinition('korean-general/book-3'))!
    const kit = extendEbookKit(koreanGeneralSeriesKit, { coreKit: { NoteCallout: seen } })
    const note = { blockId: 'n', kind: 'page-note', payload: { tone: 'tip', label: 'Chú thích', body: '가' } }
    render(<EbookChapterRenderer document={docOf([note])} host={makeHost()} volume={{ ...base, kit }} />)
    expect(seen.mock.calls[0]?.[0]).toMatchObject({ label: 'Chú thích' })
  })
})

describe('speaking drill with printed tables', () => {
  const table = (blockId: string, text: string) => ({ blockId, kind: 'cue-table', payload: { headers: ['가', '나'], rows: [{ lineId: `${blockId}-r`, cells: [text, '값'] }] } })
  const drill = { blockId: 'd', kind: 'speaking-drill', payload: { modelTableBlockId: 'm', cueTableBlockId: 'c', modelLines: [{ lineId: 'l1', speaker: '흐엉', text: '모형 대화' }] } }

  it('draws the model table in the model and the cues under it, once each', () => {
    const { container } = render(<EbookChapterRenderer document={docOf([table('m', '모형 표'), drill, table('c', '연습 표')])} host={makeHost()} />)
    const text = container.textContent ?? ''
    expect(text.indexOf('모형 표')).toBeLessThan(text.indexOf('모형 대화'))
    expect(text.indexOf('모형 대화')).toBeLessThan(text.indexOf('연습 표'))
    expect(screen.getAllByText('모형 표')).toHaveLength(1)
    expect(screen.getAllByText('연습 표')).toHaveLength(1)
  })

  it('refuses a reference to another kind of block', () => {
    const note = { blockId: 'm', kind: 'page-note', payload: { body: '가' } }
    expect(() => docOf([note, drill, table('c', '연습 표')])).toThrow(/cue-table/)
  })
})

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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
    translations: {},
    ...overrides,
  }
}

function docOf(blocks: unknown[]): EbookChapterDocument {
  return ebookChapterDocumentSchema.parse({
    schemaVersion: 1,
    templateKey: 'korean-general/book-4',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'practice', blocks }],
  })
}

async function draw(blocks: unknown[], overrides: Partial<EbookRuntimeHost> = {}, mode: 'crafted' | 'reading' = 'crafted') {
  const volume = await loadVolumeDefinition('korean-general/book-4')
  return render(<EbookChapterRenderer document={docOf(blocks)} volume={volume} host={makeHost(overrides)} mode={mode} />)
}

const grammar = (extra: Record<string, unknown> = {}) => ({
  blockId: 'g1',
  kind: 'grammar-box',
  payload: { title: '-pattern', pattern: 'V-pattern', explanation: 'Explained.', examples: [{ lineId: 'g1-e1', text: 'First example.' }], ...extra },
})

const table = {
  blockId: 'g1-table',
  kind: 'cue-table',
  payload: { headers: ['form', 'now'], rows: [{ lineId: 'g1-t1', cells: ['verb', '-now'] }] },
}

const dialogue = { blockId: 'g1-dlg', kind: 'example-box', payload: { lines: [{ lineId: 'g1-d1', speaker: 'A', text: 'Spoken line.' }] } }

const orderOf = (container: HTMLElement, texts: readonly string[]) => texts.map((text) => (container.textContent ?? '').indexOf(text))
const isAscending = (positions: readonly number[]) => positions.every((at, idx) => at >= 0 && (idx === 0 || at > (positions[idx - 1] ?? 0)))

describe('grammar box in the order of the printed page', () => {
  it.each(['crafted', 'reading'] as const)('draws the form table between the explanation and the examples (%s)', async (mode) => {
    const { container } = await draw([grammar({ tableBlockId: 'g1-table' }), table, dialogue], {}, mode)
    expect(isAscending(orderOf(container, ['Explained.', '-now', 'First example.', 'Spoken line.']))).toBe(true)
    expect(container.querySelectorAll('[data-block="g1-table"]')).toHaveLength(1)
  })

  it('keeps the table after the examples when the box does not name it', async () => {
    const { container } = await draw([grammar(), table, dialogue])
    expect(isAscending(orderOf(container, ['Explained.', 'First example.', '-now', 'Spoken line.']))).toBe(true)
  })

  it('leaves out examples that the book prints on the next page', async () => {
    const { container } = await draw([grammar({ examplesOnNextPage: true })])
    expect(container.textContent).toContain('Explained.')
    expect(container.textContent).not.toContain('First example.')
  })

  it.each([
    ['a missing block', [grammar({ tableBlockId: 'g1-table' }), dialogue]],
    ['a block that is not a table', [grammar({ tableBlockId: 'g1-dlg' }), dialogue]],
    ['a table that does not follow the box', [grammar({ tableBlockId: 'g1-table' }), dialogue, table]],
  ])('rejects %s', (_name, blocks) => {
    expect(() => docOf(blocks)).toThrow()
  })
})

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  type EbookRuntimeHost,
  type EbookUiControls,
} from '../src/core/renderer/index.ts'
import {
  checkTranslationKeyCoverage,
  cueTableCellText,
  ebookChapterDocumentSchema,
  extractMediaAssetIds,
  extractTranslationKeys,
  formatMinTemplateVersion,
  isExerciseBlock,
  migrateEbookDocument,
  parseMinTemplateVersion,
  UNSUPPORTED_BLOCK_TYPE_ID,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const controls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
    <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  Input: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} aria-label={ariaLabel} />
  ),
  Textarea: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} aria-label={ariaLabel} />
  ),
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls,
    resolveMediaUrl: () => null,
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

function rawDoc(blocks: unknown[], extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    direction: 'ltr',
    pages: [{ pageId: 'p-1', pageOrder: 1, pageLabel: '1', side: 'right', pageKind: 'lesson', blocks }],
    ...extra,
  }
}

const HANGEUL_BLOCK = {
  blockId: 'b-hangeul',
  kind: 'hangeul-stroke-table',
  payload: {
    caption: 'Basic vowels',
    rows: [
      { rowId: 'r-a', glyph: 'ㅏ', name: 'a', romanization: 'a', strokes: ['ㅣ', 'ㅡ'], practiceCount: 3, audioCue: { cueId: 'c-a', assetId: 'asset-audio-1', startMs: 0, endMs: 900 } },
      { rowId: 'r-eo', glyph: 'ㅓ', romanization: 'eo', strokes: ['ㅡ', 'ㅣ'] },
    ],
  },
}

const CUE_TABLE_BLOCK = {
  blockId: 'b-cue',
  kind: 'cue-table',
  payload: {
    caption: 'Numbers',
    headers: ['Korean', 'Meaning'],
    rows: [
      { lineId: 'r-1', cells: [{ text: '하나', audioCue: { cueId: 'c-one', assetId: 'asset-audio-2', startMs: 0, endMs: 700 }, vocabId: 'v-one' }, 'one'] },
      { lineId: 'r-2', cells: ['둘', 'two'] },
    ],
  },
}

describe('ebook freeze v1 remediation: version gate and tolerant parse', () => {
  it('rejects a future schemaVersion as unsupported_future_version instead of invalid', () => {
    const result = migrateEbookDocument(rawDoc([], { schemaVersion: 2 }))
    expect(result).toEqual({ ok: false, reason: 'unsupported_future_version', schemaVersion: 2 })
  })

  it('replaces an unknown block kind with a placeholder and keeps every other block when tolerant', () => {
    const doc = rawDoc([
      { blockId: 'b-intro', kind: 'section-heading', payload: { title: 'Intro', level: 2 } },
      { blockId: 'b-future', kind: 'hologram-3d', fallbackText: 'A 3D model of the vowel chart', payload: { modelAssetId: 'x' } },
      { blockId: 'b-note', kind: 'page-note', payload: { tone: 'info', body: 'Still readable' } },
    ])
    expect(migrateEbookDocument(doc).ok).toBe(false)

    const result = migrateEbookDocument(doc, { tolerateUnknownBlocks: true })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.replacedBlocks).toEqual([expect.objectContaining({ pageId: 'p-1', blockId: 'b-future', kind: 'hologram-3d' })])
    const blocks = result.document.pages[0]?.blocks ?? []
    expect(blocks.map((b) => b.kind)).toEqual(['section-heading', 'custom', 'page-note'])
    const placeholder = blocks[1]
    expect(placeholder?.kind === 'custom' && placeholder.payload.customTypeId).toBe(UNSUPPORTED_BLOCK_TYPE_ID)

    render(<EbookChapterRenderer document={result.document} host={makeHost()} volume={null} mode="reading" />)
    expect(screen.getByText('Intro')).toBeTruthy()
    expect(screen.getByText('Still readable')).toBeTruthy()
    expect(screen.getByText('A 3D model of the vowel chart')).toBeTruthy()
    expect(document.querySelector('[data-ebook-unsupported-block]')).not.toBeNull()
  })

  it('keeps the chapter readable when a future page has an unknown side or a long pageLabel', () => {
    const base = rawDoc([{ blockId: 'b-note', kind: 'page-note', payload: { tone: 'info', body: 'Body' } }]) as { pages: Record<string, unknown>[] }
    const page = base.pages[0] ?? {}
    const doc = {
      ...base,
      pages: [
        { ...page, side: 'center' },
        { ...page, pageId: 'p-2', pageOrder: 2, pageLabel: 'x'.repeat(41), blocks: [{ blockId: 'b-note-2', kind: 'page-note', payload: { tone: 'info', body: 'Two' } }] },
      ],
    }
    expect(migrateEbookDocument(doc).ok).toBe(false)
    const result = migrateEbookDocument(doc, { tolerateUnknownBlocks: true })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.pages[0]?.side).toBeUndefined()
    expect(result.document.pages[1]?.pageLabel).toBe('x'.repeat(40))
    expect(result.replacedBlocks).toEqual([])
  })

  it('accepts an optional author fallbackText on every block', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(
      rawDoc([{ blockId: 'b-note', kind: 'page-note', fallbackText: 'Plain text', payload: { tone: 'info', body: 'Body' } }]),
    )
    expect(parsed.success).toBe(true)
  })

  it('parses minTemplateVersion as the integer template version, accepting legacy semver text', () => {
    expect(parseMinTemplateVersion('1.0.0')).toBe(1)
    expect(parseMinTemplateVersion('2')).toBe(2)
    expect(parseMinTemplateVersion(3)).toBe(3)
    expect(parseMinTemplateVersion(null)).toBe(1)
    expect(parseMinTemplateVersion('garbage')).toBe(1)
    expect(formatMinTemplateVersion(2)).toBe('2')
  })
})

describe('ebook freeze v1 remediation: hangeul-stroke-table and rich cue-table cells', () => {
  const doc = ebookChapterDocumentSchema.parse(rawDoc([HANGEUL_BLOCK, CUE_TABLE_BLOCK])) as EbookChapterDocument

  it('collects row cue ids and media of the new blocks', () => {
    const clash = structuredClone(CUE_TABLE_BLOCK)
    clash.payload.rows[0]!.cells[0] = { text: '하나', audioCue: { cueId: 'c-a', assetId: 'asset-audio-2', startMs: 0, endMs: 700 }, vocabId: 'v-one' }
    expect(ebookChapterDocumentSchema.safeParse(rawDoc([HANGEUL_BLOCK, clash])).success).toBe(false)
    expect([...extractMediaAssetIds(doc)].sort()).toEqual(['asset-audio-1', 'asset-audio-2'])
    expect(isExerciseBlock(doc.pages[0]!.blocks[0]!)).toBe(false)
    expect(cueTableCellText({ text: '하나' })).toBe('하나')
    expect(cueTableCellText('둘')).toBe('둘')
  })

  it('renders the Hangeul sample in crafted mode through the series kit, with audio and practice cells', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-1')
    const onPlayAudio = vi.fn()
    const host = makeHost({ onPlayAudio, resolveMediaUrl: () => 'blob:audio' })
    const { container } = render(<EbookChapterRenderer document={doc} host={host} volume={volume} mode="crafted" />)
    const table = container.querySelector('[data-hangeul-table]')
    expect(table).not.toBeNull()
    expect(table?.textContent).toContain('ㅏ')
    expect(table?.textContent).toContain('ㅓ')
    expect(table?.textContent).toContain('[eo]')
    expect(table?.querySelectorAll('button').length).toBeGreaterThan(0)
    expect(container.querySelector('[data-book="korean-general/book-1"]')).not.toBeNull()
  })

  it('renders the Hangeul sample in reading mode without practice cells', () => {
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />)
    const table = container.querySelector('[data-hangeul-table]')
    expect(table?.textContent).toContain('ㅏ')
    expect(table?.textContent).toContain('ㅣ')
    expect(container.querySelector('[data-ebook-mode="reading"]')).not.toBeNull()
  })

  it('renders rich cue-table cells with their vocab link and audio trigger', () => {
    const onOpenVocab = vi.fn()
    render(<EbookChapterRenderer document={doc} host={makeHost({ onOpenVocab })} volume={null} mode="reading" />)
    fireEvent.click(screen.getByRole('button', { name: '하나' }))
    expect(onOpenVocab).toHaveBeenCalledWith(expect.objectContaining({ vocabId: 'v-one', term: '하나' }))
    expect(screen.getByText('two')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Numbers' })).toBeTruthy()
  })
})

describe('ebook freeze v1 remediation: translation keys', () => {
  it('lists prompt, explanation, item prompt, caption and alt keys, and reports missing and unexpected translations', () => {
    const doc = ebookChapterDocumentSchema.parse(
      rawDoc([
        {
          blockId: 'b-choice',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: 'Pick one',
            items: [{ itemId: 'i-1', prompt: 'Which?', options: [{ optionId: 'o-1', label: 'A' }, { optionId: 'o-2', label: 'B' }], correctOptionIds: ['o-1'] }],
          },
        },
        { blockId: 'b-ill', kind: 'illustration', payload: { assetId: 'asset-img', alt: 'A cat', caption: 'Cat' } },
      ]),
    ) as EbookChapterDocument
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(
      expect.arrayContaining(['prompt:b-choice', 'itemPrompt:b-choice:i-1', 'caption:b-ill', 'alt:b-ill']),
    )
    const report = checkTranslationKeyCoverage(doc, { 'prompt:b-choice': 'Chon mot', 'prompt:b-gone': 'x', 'not a key': 'y' }, keys)
    expect(report.missing).toContain('alt:b-ill')
    expect(report.unexpected).toContain('prompt:b-gone')
    expect(report.malformed).toContain('not a key')
  })
})

describe('ebook freeze v1 remediation: exercise footer and numbering', () => {
  const doc = ebookChapterDocumentSchema.parse(
    rawDoc([
      {
        blockId: 'b-fill',
        kind: 'exercise-fill',
        exerciseVersion: 2,
        payload: {
          items: [
            { itemId: 'f-1', promptBefore: 'A very long sentence that wraps on a narrow phone screen before the blank ', acceptedAnswers: ['학생'] },
            { itemId: 'f-2', promptBefore: '저는 ', acceptedAnswers: ['선생님'] },
          ],
        },
      },
    ]),
  ) as EbookChapterDocument

  it('offers Reset when an item is checked but every answer was cleared', () => {
    const answers = { 'b-fill:f-1': { value: { kind: 'text' as const, value: '' }, exerciseVersion: 2, checked: true } }
    render(<EbookChapterRenderer document={doc} host={makeHost({ answers })} volume={null} mode="reading" />)
    expect(screen.getByRole('button', { name: 'ebook.exercise.reset' })).toBeTruthy()
  })

  it('hides the footer when there is nothing to check, reset or score', () => {
    const answers = {}
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost({ answers, onCheckBlock: undefined })} volume={null} mode="reading" />)
    const footer = container.querySelector('[data-exercise-footer]')
    expect(footer === null || footer.querySelector('button') !== null).toBe(true)
  })

  it('keeps the item number in its own non-shrinking column so it never sits alone on a line', () => {
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />)
    const rows = container.querySelectorAll('[data-numbered-row]')
    expect(rows.length).toBe(2)
    expect(rows[0]?.className).toContain('flex')
    expect(rows[0]?.firstElementChild?.className).toContain('shrink-0')
  })

  it('wraps a level-3 heading of the series kit instead of overflowing', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-2')
    const headingDoc = ebookChapterDocumentSchema.parse(
      rawDoc([{ blockId: 'b-h3', kind: 'section-heading', payload: { title: 'Listen and repeat', subtitle: 'Track 12', level: 3 } }], {
        templateKey: 'korean-general/book-2',
      }),
    ) as EbookChapterDocument
    const { container } = render(<EbookChapterRenderer document={headingDoc} host={makeHost()} volume={volume} mode="crafted" />)
    const heading = container.querySelector('[data-section-level="3"]')
    expect(heading?.className).toContain('flex-wrap')
    expect(container.querySelector('[data-book="korean-general/book-2"]')).not.toBeNull()
  })
})

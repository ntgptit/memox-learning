import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK1_U10_PICTURE_FILL_BLOCK } from '../fixtures/korean-general-book1-u10-picture-fill.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  exerciseFillItemSchema,
  migrateEbookDocument,
  UNSUPPORTED_BLOCK_TYPE_ID,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function docOf(...blocks: readonly unknown[]): EbookChapterDocument {
  return {
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    pages: [{ pageId: 'p-225', pageOrder: 1, pageLabel: '225', pageKind: 'exercise', blocks: [...(blocks as EbookBlock[])] }],
  }
}

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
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
  }
}

describe('single-blank fill item prompt', () => {
  const base = { itemId: 'f-1', acceptedAnswers: ['할아버지'] }

  it('accepts a picture as the prompt', () => {
    expect(exerciseFillItemSchema.safeParse({ ...base, assetId: 'b1-fam-grandfather' }).success).toBe(true)
  })

  it('accepts a text prompt', () => {
    expect(exerciseFillItemSchema.safeParse({ ...base, promptBefore: '우리 할아버지' }).success).toBe(true)
  })

  it('rejects an item with neither a text prompt nor a picture', () => {
    const result = exerciseFillItemSchema.safeParse(base)
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Single-blank exercise-fill item needs promptBefore or assetId (a picture prompt) when segments is omitted',
    ])
  })
})

describe('real Book 1 U10 p.225 picture fill', () => {
  const items = BOOK1_U10_PICTURE_FILL_BLOCK.kind === 'exercise-fill' ? (BOOK1_U10_PICTURE_FILL_BLOCK.payload.items ?? []) : []

  it('copies the deployed picture items: an image and one blank each, no text prompt', () => {
    expect(items).toHaveLength(9)
    expect(items.every((item) => item.assetId !== undefined && item.promptBefore === undefined && item.segments === undefined)).toBe(true)
  })

  it('passes the strict migration with no replaced block', () => {
    const strict = migrateEbookDocument(docOf(BOOK1_U10_PICTURE_FILL_BLOCK))
    expect(strict.ok).toBe(true)
    const tolerant = migrateEbookDocument(docOf(BOOK1_U10_PICTURE_FILL_BLOCK), { tolerateUnknownBlocks: true })
    expect(tolerant.ok && tolerant.replacedBlocks).toEqual([])
  })

  it.each([
    ['fallback kit', null],
    ['book 1 kit', 'korean-general/book-1'],
  ] as const)('renders one blank and one picture per item with the %s', async (_label, templateKey) => {
    const volume = templateKey ? await loadVolumeDefinition(templateKey) : null
    const { container } = render(
      <EbookChapterRenderer document={docOf(BOOK1_U10_PICTURE_FILL_BLOCK)} host={makeHost()} volume={volume} mode={volume ? 'crafted' : 'reading'} />,
    )
    expect(container.querySelectorAll('input[data-ebook-blank]')).toHaveLength(items.length)
    const sources = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    for (const item of items) expect(sources).toContain(`https://media.example/${item.assetId}.webp`)
  })

  it('reports a block the schema refuses through replacedBlocks instead of hiding it', () => {
    const broken = structuredClone(BOOK1_U10_PICTURE_FILL_BLOCK) as Extract<EbookBlock, { kind: 'exercise-fill' }>
    for (const item of broken.payload.items ?? []) delete item.assetId
    expect(migrateEbookDocument(docOf(broken)).ok).toBe(false)
    const tolerant = migrateEbookDocument(docOf(broken), { tolerateUnknownBlocks: true })
    expect(tolerant.ok).toBe(true)
    if (!tolerant.ok) return
    expect(tolerant.replacedBlocks.map((block) => [block.blockId, block.kind])).toEqual([['u10-p225-q1', 'exercise-fill']])
    expect(tolerant.replacedBlocks[0]?.issues.join('\n')).toContain('needs promptBefore or assetId')
    const placeholder = tolerant.document.pages[0]?.blocks[0]
    expect(placeholder).toMatchObject({ kind: 'custom', payload: { customTypeId: UNSUPPORTED_BLOCK_TYPE_ID } })
  })

  it('tells a refused known block apart from an unknown kind in the placeholder', () => {
    const broken = structuredClone(BOOK1_U10_PICTURE_FILL_BLOCK) as Extract<EbookBlock, { kind: 'exercise-fill' }>
    for (const item of broken.payload.items ?? []) delete item.assetId
    const unknown = { blockId: 'future-1', kind: 'future-widget', payload: {} }
    const tolerant = migrateEbookDocument(docOf(broken, unknown), { tolerateUnknownBlocks: true })
    expect(tolerant.ok).toBe(true)
    if (!tolerant.ok) return
    expect(tolerant.replacedBlocks.map((block) => block.issuePaths[0])).toEqual([
      'pages.0.blocks.0.payload.items.0.promptBefore',
      'pages.0.blocks.1.kind',
    ])
    const { container } = render(<EbookChapterRenderer document={tolerant.document} host={makeHost()} volume={null} mode="reading" />)
    const notices = [...container.querySelectorAll('[data-ebook-unsupported-block]')]
    expect(notices).toHaveLength(2)
    expect(notices[0]?.getAttribute('data-ebook-broken-block')).toBe('exercise-fill')
    expect(notices[0]?.textContent).toContain(formatDefaultEbookMessage('ebook.block.brokenBody'))
    expect(notices[0]?.textContent).not.toContain(formatDefaultEbookMessage('ebook.block.unsupportedBody'))
    expect(notices[1]?.hasAttribute('data-ebook-broken-block')).toBe(false)
    expect(notices[1]?.textContent).toContain(formatDefaultEbookMessage('ebook.block.unsupportedTitle'))
  })
})

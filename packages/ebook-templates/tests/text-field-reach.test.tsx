import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BOOK1_ITEM_HINT_BLOCKS } from '../fixtures/korean-general-book1-item-hints.ts'
import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK1_WRITE_LIMIT_BLOCKS, BOOK2_WRITE_LIMIT_BLOCKS } from '../fixtures/korean-general-book12-write-limits.ts'
import { BOOK3_ARTIFACT_PAGE } from '../fixtures/korean-general-book3-artifacts.ts'
import { BOOK456_ARTIFACT_PAGE } from '../fixtures/korean-general-book456-artifacts.ts'
import { BOOK456_SCHEMA_A_PAGE } from '../fixtures/korean-general-book456-schema-a.ts'
import { BOOK456_SCHEMA_B_PAGE } from '../fixtures/korean-general-book456-schema-b.ts'
import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookBlock, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

type EbookPage = EbookChapterDocument['pages'][number]

const TEXT_KEYS = new Set([
  'alt', 'badge', 'body', 'caption', 'chips', 'cueChips', 'explanation', 'headers', 'hint', 'label', 'modelLabel', 'name',
  'pageLabel', 'pattern', 'pictureNames', 'prompt', 'promptAfter', 'promptBefore', 'pronunciation', 'romanization', 'ruleText', 'sourceNote',
  'speaker', 'spoken', 'struckChips', 'subtitle', 'tabLabel', 'term', 'text', 'title', 'value', 'wordBank', 'written',
  'acceptedAnswers', 'sampleAnswer', 'transcriptFallback', 'fallbackText', 'exclusiveGroup', 'partOfSpeech',
])

const NOT_SHOWN_BY_DESIGN = [
  /:fallbackText$/,
  /\.audioCue\.transcriptFallback$/,
  /\.acceptedAnswers\[\]$/,
  /\.sampleAnswer$/,
  /\.sampleLines\.(speaker|text)$/,
  /\.exclusiveGroup$/,
  /\.partOfSpeech$/,
]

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

function pageDoc(pageId: string, blocks: readonly EbookBlock[]): EbookChapterDocument {
  return { ...KOREAN_GENERAL_UNIT1_DOCUMENT, pages: [{ pageId, pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks: [...blocks] }] }
}

function docOfPage(page: EbookPage): EbookChapterDocument {
  return { ...KOREAN_GENERAL_UNIT1_DOCUMENT, pages: [{ ...page, pageOrder: 1 }] }
}

type Leaf = { token: string; pattern: string; holder: Record<string | number, unknown>; key: string | number; original: string }

function tokenize(node: unknown, path: readonly string[], kind: string, leaves: Leaf[], parentKey: string): void {
  if (Array.isArray(node)) {
    node.forEach((child, idx) => {
      if (typeof child === 'string' && TEXT_KEYS.has(parentKey)) {
        leaves.push({ token: `QZ${String(leaves.length)}Q`, pattern: `${kind}:${path.join('.')}[]`, holder: node as never, key: idx, original: child })
      } else tokenize(child, path, kind, leaves, parentKey)
    })
    return
  }
  if (node === null || typeof node !== 'object') return
  const obj = node as Record<string, unknown>
  const isBlock = typeof obj.kind === 'string' && typeof obj.blockId === 'string'
  const nextKind = isBlock ? String(obj.kind) : kind
  const base = isBlock ? [] : path
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string' && TEXT_KEYS.has(key)) {
      leaves.push({ token: `QZ${String(leaves.length)}Q`, pattern: `${nextKind}:${[...base, key].join('.')}`, holder: obj, key, original: value })
    } else tokenize(value, [...base, key], nextKind, leaves, key)
  }
}

const FIXTURE_DOCS: ReadonlyArray<readonly [string, EbookChapterDocument]> = [
  ['book 1 unit 1', KOREAN_GENERAL_UNIT1_DOCUMENT],
  ['sample chapter', SAMPLE_CHAPTER_DOC],
  ['book 3 artifacts', docOfPage(BOOK3_ARTIFACT_PAGE)],
  ['book 4–6 artifacts', docOfPage(BOOK456_ARTIFACT_PAGE)],
  ['book 4–6 schema a', docOfPage(BOOK456_SCHEMA_A_PAGE)],
  ['book 4–6 schema b', docOfPage(BOOK456_SCHEMA_B_PAGE)],
  ['book 1–2 write limits', pageDoc('p-w', [...BOOK1_WRITE_LIMIT_BLOCKS, ...BOOK2_WRITE_LIMIT_BLOCKS])],
  ['book 1 item hints', pageDoc('p-h', BOOK1_ITEM_HINT_BLOCKS)],
]

describe('every text field of the schema reaches the reader', () => {
  it('renders each text field of the fixtures at least once unless it is hidden by design', async () => {
    const seen = new Map<string, boolean>()
    for (const [label, source] of FIXTURE_DOCS) {
      const doc = structuredClone(source)
      const leaves: Leaf[] = []
      tokenize(doc.pages, [], 'page', leaves, '')
      for (const leaf of leaves) leaf.holder[leaf.key] = `${leaf.original} ${leaf.token}`
      const parsed = ebookChapterDocumentSchema.safeParse(doc)
      expect(parsed.success, `${label}: ${parsed.success ? '' : JSON.stringify(parsed.error.issues[0])}`).toBe(true)
      let html = ''
      for (const volume of [null, await loadVolumeDefinition(doc.templateKey)]) {
        const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode={volume ? 'crafted' : 'reading'} />)
        html += container.innerHTML
        cleanup()
      }
      for (const leaf of leaves) seen.set(leaf.pattern, (seen.get(leaf.pattern) ?? false) || html.includes(leaf.token))
    }
    const unread = [...seen].filter(([pattern, wasSeen]) => !wasSeen && !NOT_SHOWN_BY_DESIGN.some((re) => re.test(pattern))).map(([pattern]) => pattern)
    expect(unread).toEqual([])
    expect(seen.size).toBeGreaterThanOrEqual(70)
  })

  it('shows the vocab pronunciation, the diagram caption and the grammar example speaker', () => {
    const blocks: EbookBlock[] = [
      {
        kind: 'vocab-grid',
        blockId: 'vg-months',
        payload: { entries: [{ vocabId: 'vg-6', term: '6월', pronunciation: '유월' }] },
      },
      {
        kind: 'labeled-diagram',
        blockId: 'ld-route',
        payload: {
          assetId: 'b1-route',
          alt: '길 그림',
          caption: '집 → **학교** → 공원',
          hotspots: [{ itemId: 'ld-route-1', label: '집', x: 10, y: 10 }],
        },
      },
      {
        kind: 'grammar-box',
        blockId: 'gb-ask',
        payload: {
          title: '-지요?',
          pattern: 'A/V-지요?',
          examples: [
            { lineId: 'gb-ask-1', speaker: 'A', text: '그 영화 정말 재미있지요?' },
            { lineId: 'gb-ask-2', speaker: 'B', text: '네, 정말 재미있었어요.' },
          ],
        },
      },
    ]
    expect(ebookChapterDocumentSchema.parse(pageDoc('p-t', blocks)).pages[0]?.blocks[2]).toMatchObject({
      payload: { examples: [{ speaker: 'A' }, { speaker: 'B' }] },
    })
    const { container } = render(<EbookChapterRenderer document={pageDoc('p-t', blocks)} host={makeHost()} volume={null} mode="reading" />)
    expect(container.querySelector('[data-vocab-kind="vocab-grid"]')?.textContent).toContain('[유월]')
    expect(container.querySelector('[data-diagram-caption]')?.textContent).toBe('집 → 학교 → 공원')
    const grammar = container.querySelector('[data-grammar-box="gb-ask"]')?.textContent ?? ''
    expect(grammar).toContain('A:그 영화 정말 재미있지요?')
    expect(grammar).toContain('B:네, 정말 재미있었어요.')
  })
})

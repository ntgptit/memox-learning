import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK3_ARTIFACT_PAGE } from '../fixtures/korean-general-book3-artifacts.ts'
import { BOOK456_ARTIFACT_PAGE } from '../fixtures/korean-general-book456-artifacts.ts'
import { BOOK456_SCHEMA_A_PAGE } from '../fixtures/korean-general-book456-schema-a.ts'
import { BOOK456_SCHEMA_B_PAGE } from '../fixtures/korean-general-book456-schema-b.ts'
import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../src/core/primitives/index.ts'
import { EbookChapterRenderer, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import {
  CORE_BLOCK_KINDS,
  ARTIFACT_CARD_VARIANTS,
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const UNDER = '밑줄'
const BOLD = '굵게'
const RAW_UNDER = `__${UNDER}__`
const RAW_BOLD = `**${BOLD}**`
const MARKED = ` ${RAW_UNDER} ${RAW_BOLD}`

const REFERENCE_KEY = /(^kind$|^variant$|^style$|^tone$|^layout$|Id$|Ids$|^src$|^href$|^url$|^lang$|^templateKey$|^glyph$)/

type MarkedLeaf = { path: string; holder: Record<string | number, unknown>; key: string | number; original: string }

function markLeaves(node: unknown, path: readonly (string | number)[], parentKey: string, leaves: MarkedLeaf[]): void {
  if (Array.isArray(node)) {
    node.forEach((child, idx) => {
      if (typeof child === 'string') {
        if (REFERENCE_KEY.test(parentKey)) return
        leaves.push({ path: [...path, idx].join('.'), holder: node as never, key: idx, original: child })
        ;(node as unknown[])[idx] = `${child}${MARKED}`
      } else markLeaves(child, [...path, idx], parentKey, leaves)
    })
    return
  }
  if (node === null || typeof node !== 'object') return
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (typeof value === 'string') {
      if (REFERENCE_KEY.test(key)) continue
      leaves.push({ path: [...path, key].join('.'), holder: node as never, key, original: value })
      ;(node as Record<string, unknown>)[key] = `${value}${MARKED}`
    } else markLeaves(value, [...path, key], key, leaves)
  }
}

function markEveryTextLeaf(document: EbookChapterDocument): { document: EbookChapterDocument; marked: number } {
  const doc = structuredClone(document)
  const leaves: MarkedLeaf[] = []
  doc.pages.forEach((page, pageIdx) => markLeaves(page.blocks, ['pages', pageIdx, 'blocks'], 'blocks', leaves))
  for (let round = 0; round < 5; round += 1) {
    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    if (parsed.success) break
    for (const issue of parsed.error.issues) {
      const issuePath = issue.path.map(String).join('.')
      for (const leaf of leaves) {
        if (issuePath === leaf.path || issuePath.startsWith(`${leaf.path}.`)) leaf.holder[leaf.key] = leaf.original
      }
    }
  }
  return { document: doc, marked: leaves.filter((leaf) => leaf.holder[leaf.key] !== leaf.original).length }
}

function stroke(): EbookBlock {
  return {
    kind: 'hangeul-stroke-table',
    blockId: 'g-stroke',
    payload: { caption: '자음', rows: [{ rowId: 'g-r1', glyph: 'ㄱ', name: '기역', romanization: 'g' }] },
  }
}

function extraBlocks(): EbookBlock[] {
  return [
    { kind: 'divider', blockId: 'g-div', payload: { style: 'solid' } },
    { kind: 'vocab-strip', blockId: 'g-strip', payload: { title: '단어', entries: [{ vocabId: 'g-v1', term: '학교' }] } },
    stroke(),
    {
      kind: 'exercise-table',
      blockId: 'g-table',
      exerciseVersion: 1,
      payload: {
        prompt: '표를 완성하십시오.',
        headers: ['이름', '장소'],
        rows: [
          {
            rowId: 'g-table-r1',
            cells: [
              { kind: 'static', text: '민수' },
              { kind: 'input', itemId: 'g-table-t1', acceptedAnswers: ['도서관'] },
            ],
          },
        ],
      },
    },
    {
      kind: 'speaking-drill',
      blockId: 'g-drill',
      payload: {
        prompt: '말해 보세요.',
        modelLabel: '보기',
        modelLines: [
          { lineId: 'g-drill-l1', speaker: '가', text: '뭐예요?' },
          { lineId: 'g-drill-l2', speaker: '나', text: '책이에요.' },
        ],
        cuePairs: [{ itemId: 'g-drill-c1', chips: ['책'], sampleAnswer: '책이에요.', sampleLines: [{ speaker: '가', text: '책이에요.' }] }],
      },
    },
    {
      kind: 'speaking-drill',
      blockId: 'g-drill-memo',
      payload: {
        prompt: '말해 보세요.',
        variant: 'memo-card',
        modelLines: [{ lineId: 'g-memo-l1', speaker: '가', text: '뭐예요?' }],
        cuePairs: [{ itemId: 'g-memo-c1', chips: ['책'] }],
      },
    },
    {
      kind: 'speaking-drill',
      blockId: 'g-drill-cue',
      payload: {
        prompt: '말해 보세요.',
        variant: 'cue-table',
        modelLines: [{ lineId: 'g-cue-l1', speaker: '가', text: '뭐예요?' }],
        cuePairs: [{ itemId: 'g-cue-c1', chips: ['책', '가방'] }],
      },
    },
    {
      kind: 'illustration-gallery',
      blockId: 'g-gallery',
      payload: { items: [{ itemId: 'g-gal-1', assetId: 'asset-g1', alt: '학교 사진', caption: '학교' }] },
    },
    ...ARTIFACT_CARD_VARIANTS.map(
      (variant): EbookBlock => ({
        kind: 'artifact-card',
        blockId: `g-art-${variant}`,
        payload: {
          variant,
          title: '알림',
          fields: [{ fieldId: `g-art-${variant}-f1`, label: '날짜', value: '3월 2일' }],
          lines: [
            { lineId: `g-art-${variant}-l1`, text: '모집합니다.' },
            { lineId: `g-art-${variant}-l2`, text: '> 인용입니다.' },
          ],
        },
      }),
    ),
  ]
}

function allBlocks(): EbookBlock[] {
  return [
    ...KOREAN_GENERAL_UNIT1_DOCUMENT.pages.flatMap((page) => page.blocks),
    ...SAMPLE_CHAPTER_DOC.pages.flatMap((page) => page.blocks),
    ...BOOK3_ARTIFACT_PAGE.blocks,
    ...BOOK456_ARTIFACT_PAGE.blocks,
    ...BOOK456_SCHEMA_A_PAGE.blocks,
    ...BOOK456_SCHEMA_B_PAGE.blocks,
    ...extraBlocks(),
  ]
}

function markedDocument(): EbookChapterDocument {
  const seen = new Set<string>()
  const blocks = allBlocks().filter((block) => {
    if (seen.has(block.blockId)) return false
    seen.add(block.blockId)
    return true
  })
  return {
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    templateKey: 'korean-general/book-5',
    pages: blocks.map((block, idx) => ({
      pageId: `g-page-${String(idx)}`,
      pageOrder: idx + 1,
      pageLabel: String(idx + 1),
      pageKind: 'lesson',
      blocks: [block],
    })),
  }
}

const MARKED_DOCUMENT = markEveryTextLeaf(markedDocument())

const controls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
    <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  Input: ({ value, onChange, placeholder, ariaLabel }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} />
  ),
  Textarea: ({ value, onChange, placeholder, ariaLabel }) => (
    <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} />
  ),
}

function makeHost(document: EbookChapterDocument, showTranslation: boolean): EbookRuntimeHost {
  const translations = Object.fromEntries(extractTranslationKeys(document).map((key) => [key, `dịch __gạch__ **đậm** ${key}`]))
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls,
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation,
    translationLang: 'vi',
    translations,
  }
}

function rawLeaks(root: HTMLElement): string[] {
  const leaks: string[] = []
  const raw = [RAW_UNDER, RAW_BOLD, '__gạch__', '**đậm**']
  const where = (el: Element) => {
    const block = el.closest('[data-block]')
    return `${block?.getAttribute('data-block-kind') ?? '?'}/${block?.getAttribute('data-block') ?? '?'} ${el.tagName.toLowerCase()}`
  }
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? ''
    if (raw.some((token) => text.includes(token))) leaks.push(`text @${where(node.parentElement ?? root)}: ${text.slice(0, 80)}`)
  }
  for (const el of root.querySelectorAll('*')) {
    for (const attr of el.attributes) {
      if (raw.some((token) => attr.value.includes(token)) || attr.value.includes('__') || attr.value.includes('**')) {
        leaks.push(`${attr.name} @${where(el)}: ${attr.value.slice(0, 80)}`)
      }
    }
  }
  return leaks
}

describe('inline emphasis helpers', () => {
  it('leaves a run of blank underscores alone instead of reading it as an underline', () => {
    const { container } = render(<p>{renderInlineEmphasis('① ______ 됩니다. ② ______ 은/는')}</p>)
    expect(container.querySelector('u')).toBeNull()
    expect(container.textContent).toBe('① ______ 됩니다. ② ______ 은/는')
  })

  it('still underlines a marked word next to a blank', () => {
    const { container } = render(<p>{renderInlineEmphasis('___ 저는 __다른__ 것')}</p>)
    expect(container.querySelector('u')?.textContent).toBe('다른')
    expect(container.textContent).toBe('___ 저는 다른 것')
  })

  it('strips the markers for plain-text surfaces and keeps blanks', () => {
    expect(stripInlineEmphasis('이 방송의 내용과 __다른__ 것은 **무엇**입니까? ①______')).toBe('이 방송의 내용과 다른 것은 무엇입니까? ①______')
  })
})

describe('inline emphasis guard: no raw __x__ or **x** in any rendered block', () => {
  const document = MARKED_DOCUMENT.document

  it('covers every core block kind and every artifact variant with a valid chapter', () => {
    expect(MARKED_DOCUMENT.marked).toBeGreaterThan(300)
    const parsed = ebookChapterDocumentSchema.safeParse(document)
    expect(parsed.success, JSON.stringify(parsed.error?.issues.slice(0, 3))).toBe(true)
    const kinds = new Set(document.pages.flatMap((page) => page.blocks.map((block) => block.kind)))
    expect(CORE_BLOCK_KINDS.filter((kind) => !kinds.has(kind))).toEqual([])
  })

  it.each([
    ['fallback kit, translation on', null, true],
    ['fallback kit, translation off', null, false],
    ['book 5 kit, translation on', 'korean-general/book-5', true],
    ['book 5 kit, translation off', 'korean-general/book-5', false],
  ] as const)('%s', async (_label, templateKey, showTranslation) => {
    const volume = templateKey ? await loadVolumeDefinition(templateKey) : null
    const host = makeHost(document, showTranslation)
    const { container } = render(<EbookChapterRenderer document={document} host={host} volume={volume} mode={volume ? 'crafted' : 'reading'} progressiveMount={false} />)
    expect(container.querySelectorAll('u.eb-text-underline').length).toBeGreaterThan(0)
    expect(rawLeaks(container)).toEqual([])
    const closed = [...container.querySelectorAll('button[aria-expanded="false"]')]
    expect(closed.length).toBeGreaterThan(0)
    for (const button of closed) fireEvent.click(button)
    expect(container.querySelectorAll('button[aria-expanded="false"]').length).toBe(0)
    expect(rawLeaks(container)).toEqual([])
  })
})

describe('exercise-set prompts keep the print underline (V456-13)', () => {
  const set: EbookBlock = {
    kind: 'exercise-set',
    blockId: 'u05-p96-q2',
    exerciseVersion: 1,
    payload: {
      prompt: '방송을 __잘__ 듣고 답하십시오.',
      parts: [
        {
          partId: 'p1',
          kind: 'exercise-choice',
          prompt: '이 방송의 내용과 __다른__ 것은 무엇입니까?',
          payload: {
            items: [
              {
                itemId: 'u05-p96-q2-c1',
                options: [
                  { optionId: 'u05-p96-q2-c1-a', label: '① 가' },
                  { optionId: 'u05-p96-q2-c1-b', label: '② 나' },
                ],
                correctOptionIds: ['u05-p96-q2-c1-a'],
              },
            ],
          },
        },
      ],
    },
  }
  const document: EbookChapterDocument = {
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    pages: [{ pageId: 'p-96', pageOrder: 1, pageLabel: '96', pageKind: 'exercise', blocks: [set] }],
  }

  it('underlines the marked word in the set prompt, the part prompt and their translations, and keeps labels plain', () => {
    const host = {
      ...makeHost(document, true),
      translations: {
        'prompt:u05-p96-q2': 'Hãy nghe __kỹ__ và trả lời.',
        'partPrompt:u05-p96-q2:p1': 'Điều nào __khác__ với nội dung bản tin?',
      },
    }
    const { container } = render(<EbookChapterRenderer document={document} host={host} volume={null} mode="reading" />)
    const underlined = [...container.querySelectorAll('u.eb-text-underline')].map((node) => node.textContent)
    expect(underlined).toEqual(expect.arrayContaining(['잘', '다른', 'kỹ', 'khác']))
    expect(rawLeaks(container)).toEqual([])
    const group = container.querySelector('[data-exercise-part="p1"]')
    const labelText = (group?.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map((id) => container.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ')
    expect(labelText).toContain('이 방송의 내용과 다른 것은 무엇입니까?')
  })
})

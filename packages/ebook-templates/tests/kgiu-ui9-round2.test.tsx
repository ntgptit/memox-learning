// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { KGIU_FILL_BODY_LAYOUTS } from '../src/series/korean-grammar-in-use/fill-body-layouts.tsx'
import { KGIU_FILL_ITEM_LAYOUTS } from '../src/series/korean-grammar-in-use/fill-layouts.tsx'
import { KGIU_SUPPORTED_APPEARANCES_BY_KIND } from '../src/series/korean-grammar-in-use/supported-appearances.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(() => {
  cleanup()
})

const controls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaDisabled, dataAction, ariaLabel, type = 'button' }) => (
    <button
      type={type}
      onClick={ariaDisabled ? undefined : onClick}
      disabled={disabled}
      aria-disabled={ariaDisabled || undefined}
      data-action={dataAction}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  ),
  Input: ({ value, onChange, ariaLabel }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />
  ),
  Textarea: ({ value, onChange, ariaLabel }) => (
    <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />
  ),
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'kgiu-ui9-r2', chapterId: 'u-ui9-r2', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    controls,
    resolveMediaUrl: (id) => `https://example.invalid/${id}.png`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translationLang: 'en',
    uiLang: 'en',
    translations: {},
    ...overrides,
  }
}

function makeDoc(templateKey: string, pages: EbookChapterDocument['pages']): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey,
    pages,
  }
}

describe('UI-9 Round 2 (K35-K40, B12-B14, appearance registry)', () => {
  it('K35: renders column-header bar without speech bubble and regular rows below', async () => {
    const inter = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc = makeDoc('korean-grammar-in-use/intermediate', [
      {
        pageId: 'p-k35',
        pageOrder: 1,
        pageLabel: '1',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'f-k35',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'column-header',
            fallbackText: 'k35',
            payload: {
              prompt: '대화를 완성하세요.',
              items: [
                {
                  itemId: 'hdr',
                  isContext: true,
                  lines: [
                    { lineId: 'hl1', segments: [{ kind: 'text', text: '며칠 전' }] },
                    { lineId: 'hl2', segments: [{ kind: 'text', text: '오늘' }] },
                  ],
                },
                {
                  itemId: 'q1',
                  assetId: 'img-1',
                  lines: [
                    { lineId: 'l1', speaker: '가', segments: [{ kind: 'text', text: '시험 잘 봤어요?' }] },
                    { lineId: 'l2', speaker: '나', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['네'] }] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={inter!} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-column-header-bar="true"]')?.textContent).toContain('며칠 전')
    expect(container.querySelector('[data-kgiu-column-header-list="true"]')).not.toBeNull()
    expect(container.querySelector('[data-speech-bubble-box]')).toBeNull()
  })

  it('K36: renders illustration-gallery grid-3 with sm:grid-cols-3', async () => {
    const adv = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k36',
        pageOrder: 1,
        pageLabel: '2',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'g-k36',
            kind: 'illustration-gallery',
            appearance: 'grid-3',
            fallbackText: 'gallery',
            payload: {
              items: [
                { itemId: 'g1', assetId: 'a1', alt: '하나', caption: '(1)' },
                { itemId: 'g2', assetId: 'a2', alt: '둘', caption: '(2)' },
                { itemId: 'g3', assetId: 'a3', alt: '셋', caption: '(3)' },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={adv!} host={makeHost()} mode="crafted" />)
    const grid = container.querySelector('.grid[data-appearance="grid-3"]')
    expect(grid).not.toBeNull()
    expect(grid!.className).toContain('sm:grid-cols-3')
  })

  it('K37: renders a two-column example-box partitioned into clusters by groupStart', async () => {
    const inter = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc = makeDoc('korean-grammar-in-use/intermediate', [
      {
        pageId: 'p-k37',
        pageOrder: 1,
        pageLabel: '3',
        pageKind: 'lesson',
        blocks: [
          {
            blockId: 'ex-k37',
            kind: 'example-box',
            appearance: 'prose',
            fallbackText: 'examples',
            payload: {
              columns: 2,
              lines: [
                { lineId: 'e1', text: '사과를 먹었어요.' },
                { lineId: 'e2', text: '배를 먹었어요.' },
                { lineId: 'e3', text: '물을 마셨어요.', groupStart: true },
                { lineId: 'e4', text: '차를 마셨어요.' },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={inter!} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-kgiu-example="prose"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-example-cluster="true"]')).toHaveLength(2)
  })

  it('K38: renders picture-first materials before wordBank', async () => {
    const inter = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc = makeDoc('korean-grammar-in-use/intermediate', [
      {
        pageId: 'p-k38',
        pageOrder: 1,
        pageLabel: '4',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'pic-k38',
            kind: 'illustration',
            fallbackText: 'pic',
            payload: { assetId: 'img-scene', alt: 'Scene' },
          },
          {
            blockId: 'f-k38',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'picture-first',
            fallbackText: 'fill',
            payload: {
              prompt: '그림을 보고 완성하세요.',
              wordBank: ['가다', '오다'],
              materialBlockIds: ['pic-k38'],
              items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['가요'] }] }],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={inter!} host={makeHost()} mode="crafted" />)
    const matEl = container.querySelector('img[alt="Scene"]')
    const wbEl = container.querySelector('.kgiu-word-bank')
    expect(matEl).not.toBeNull()
    expect(wbEl).not.toBeNull()
    expect(Boolean(matEl!.compareDocumentPosition(wbEl!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
  })

  it('K39: emits speaker slot hooks on reading-passage paragraphs and leaves speakerless paragraphs full-width', async () => {
    const adv = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k39',
        pageOrder: 1,
        pageLabel: '5',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'rp-k39',
            kind: 'reading-passage',
            fallbackText: 'reading',
            payload: {
              paragraphs: [
                { lineId: 'p0', text: '설명 문단입니다.' },
                { lineId: 'p1', speaker: '민수', text: '안녕하세요?' },
                { lineId: 'p2', speaker: '영희', text: '반갑습니다.' },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={adv!} host={makeHost()} mode="crafted" />)
    const wrapper = container.querySelector('.eb-reading-paragraphs[data-has-speakers="true"]')
    expect(wrapper).not.toBeNull()
    expect(wrapper!.querySelector('[data-paragraph="p0"]')?.getAttribute('data-has-speaker')).toBeNull()
    expect(wrapper!.querySelector('[data-paragraph="p1"]')?.getAttribute('data-has-speaker')).toBe('true')
    expect(wrapper!.querySelectorAll('[data-slot="reading-speaker"]')).toHaveLength(2)
  })

  it('K40 & B14: renders circled-numeral-only options in one horizontal row and media left of stem on chapter-test', async () => {
    const adv = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k40-b14',
        pageOrder: 1,
        pageLabel: '6',
        pageKind: 'chapter-test',
        blocks: [
          {
            blockId: 'c-k40',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            fallbackText: 'choice',
            payload: {
              prompt: '틀린 것을 고르십시오.',
              items: [
                {
                  itemId: 'q1',
                  assetId: 'img-sign',
                  prompt: '안내 표지판을 보고 고르십시오.',
                  options: [
                    { optionId: 'o1', label: '①' },
                    { optionId: 'o2', label: '②' },
                    { optionId: 'o3', label: '③' },
                    { optionId: 'o4', label: '④' },
                  ],
                  correctOptionIds: ['o2'],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={adv!} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-choice-layout="kgiu-circled-row"]')).not.toBeNull()
    const stem = container.querySelector('[data-choice-stem-media="true"]')
    expect(stem).not.toBeNull()
    expect(stem!.className).toContain('sm:flex-row')
  })

  it('B13: inserts word joiner after leading dash in KGIU cue-table headers and headerCells', async () => {
    const inter = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc = makeDoc('korean-grammar-in-use/intermediate', [
      {
        pageId: 'p-b13',
        pageOrder: 1,
        pageLabel: '7',
        pageKind: 'lesson',
        blocks: [
          {
            blockId: 't-hdr',
            kind: 'cue-table',
            fallbackText: 't1',
            payload: {
              headers: ['구분', '–거든요', '-잖아요'],
              rows: [{ lineId: 'r1', cells: ['이유', '○', '○'] }],
            },
          },
          {
            blockId: 't-hc',
            kind: 'cue-table',
            fallbackText: 't2',
            payload: {
              headers: ['구분', '–거든요'],
              headerCells: ['구분', { cellId: 'hc1', text: '–거든요', tone: 'head' }],
              rows: [{ lineId: 'r2', cells: ['이유', '○'] }],
            },
          },
        ],
      },
    ])
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={inter!}
        host={makeHost({ showTranslation: true, translations: { 'cell:t-hc:hc1': '–거든요' } })}
        mode="crafted"
      />,
    )
    const ths = [...container.querySelectorAll('thead th')].map((el) => el.textContent ?? '')
    expect(ths).toContain('–\u2060거든요')
    expect(ths).toContain('-\u2060잖아요')
    expect(container.querySelector('thead [lang="en"]')).toBeNull()
  })

  it('keeps KGIU_SUPPORTED_APPEARANCES_BY_KIND in 1-to-1 parity with KGIU layout registries', () => {
    const expectedFill = Array.from(
      new Set([...Object.keys(KGIU_FILL_BODY_LAYOUTS), ...Object.keys(KGIU_FILL_ITEM_LAYOUTS)]),
    ).sort()
    expect(KGIU_SUPPORTED_APPEARANCES_BY_KIND['exercise-fill']).toEqual(expectedFill)
  })
})

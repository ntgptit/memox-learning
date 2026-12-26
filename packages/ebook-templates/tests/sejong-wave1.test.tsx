// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { SEJONG_LAYOUT_DOCUMENT } from './layout/sejong-layout-document.ts'

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'w1-unit', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>{children}</button>
      ),
      Input: ({ value, onChange, ariaLabel, disabled }) => (
        <input value={value} aria-label={ariaLabel} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ),
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => `https://example.test/art/${id}.png`,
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

function multiLineCharGridDoc(opts: { acceptedAnswers: string[]; size: 'xs' | 's' | 'm' | 'l' }): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'sejong/1',
    pages: [
      {
        pageId: 'w1-cg-page',
        pageOrder: 1,
        pageLabel: '10',
        side: 'right',
        pageKind: 'reading',
        blocks: [
          {
            blockId: 'w1-cg-blk',
            kind: 'exercise-fill',
            appearance: 'sj-unnumbered',
            exerciseVersion: 1,
            payload: {
              prompt: '1. 알맞은 말을 쓰세요.',
              surface: 'sj-char-grid',
              items: [
                {
                  itemId: 'w1-cg-i1',
                  lines: [
                    { lineId: 'w1-cg-l0', segments: [{ kind: 'text', text: '푸른 하늘에' }] },
                    {
                      lineId: 'w1-cg-l1',
                      segments: [
                        { kind: 'text', text: '작은 ' },
                        { kind: 'blank', blankId: 'w1-cg-b1', acceptedAnswers: opts.acceptedAnswers, size: opts.size },
                        { kind: 'text', text: ' 떠 있어요.' },
                      ],
                    },
                    {
                      lineId: 'w1-cg-l2',
                      segments: [
                        { kind: 'blank', blankId: 'w1-cg-b2', acceptedAnswers: ['별'], size: 'xs' },
                        { kind: 'text', text: ', ' },
                        { kind: 'blank', blankId: 'w1-cg-b3', acceptedAnswers: ['구름'], size: 's' },
                        { kind: 'text', text: '입니다.' },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    ],
  }
}

describe('Sejong Wave 1 multi-line grid size map & key independence', () => {
  it('maps public blank sizes (xs:1, s:2, m:3, l:5) independently of acceptedAnswers', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const host = makeHost()
    const htmlA = renderToStaticMarkup(
      <EbookChapterRenderer document={multiLineCharGridDoc({ acceptedAnswers: ['달'], size: 'm' })} host={host} volume={volume} mode="crafted" />,
    )
    const htmlB = renderToStaticMarkup(
      <EbookChapterRenderer document={multiLineCharGridDoc({ acceptedAnswers: ['은하수별자리'], size: 'm' })} host={host} volume={volume} mode="crafted" />,
    )
    expect(htmlA).toBe(htmlB)
    expect(htmlA).toContain('sj-cg-grid-static')
    expect(htmlA).toContain('data-sj-cg-multi-blank="true"')

    const expected: ReadonlyArray<readonly ['xs' | 's' | 'm' | 'l', number]> = [
      ['xs', 1],
      ['s', 2],
      ['m', 3],
      ['l', 5],
    ]
    for (const [size, span] of expected) {
      const html = renderToStaticMarkup(
        <EbookChapterRenderer document={multiLineCharGridDoc({ acceptedAnswers: ['별빛'], size })} host={host} volume={volume} mode="crafted" />,
      )
      expect(html, `size=${size}`).toContain(`--sj-cg-span:${String(span)}`)
    }
  })
})

describe('Sejong Wave 1 page types, hooks, and interactive widgets', () => {
  it('validates the extended synthetic layout document against schema', () => {
    expect(() => ebookChapterDocumentSchema.parse(SEJONG_LAYOUT_DOCUMENT)).not.toThrow()
  })

  it('renders Wave 1 appearances, layout hooks, drill-table bogi, attention split, match-chain, and review opener footer', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      chapterAccent: 'secondary',
      runningFooter: { right: '테스트 교재' },
      pages: [
        ...SEJONG_LAYOUT_DOCUMENT.pages.slice(7),
        {
          pageId: 'w1-rev-open',
          pageOrder: 99,
          pageLabel: '181',
          side: 'right',
          pageKind: 'chapter-opener',
          blocks: [
            { blockId: 'w1-rt', kind: 'section-heading', appearance: 'sj-review-title', payload: { level: 1, badge: '1~5과', title: '종합문제' } },
            {
              blockId: 'w1-rc', kind: 'exercise-choice', exerciseVersion: 1,
              frame: { frameId: 'w1-rf', kind: 'sj-review-sheet', column: 1 },
              payload: {
                prompt: '[1~2] 고르세요.',
                items: [{ itemId: 'w1-rq1', sourceLabel: '1', prompt: '가: 어디예요?\n나: ___예요.', options: [{ optionId: 'o1', label: '① 공원' }, { optionId: 'o2', label: '② 서점' }], correctOptionIds: ['o1'] }],
              },
            },
          ],
        },
      ],
    }

    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    })

    expect(container.querySelector('[data-sj-family-tree]')).not.toBeNull()
    expect(container.querySelector('[data-sj-picture-answer]')).not.toBeNull()
    expect(container.querySelector('[data-sj-gray-panel="true"] [data-sj-gp-head="true"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-boxed-item="true"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-grid-line-item]')).not.toBeNull()
    expect(container.querySelector('[data-sj-attention-cols="2"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-note="sj-form-more"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-table-cols="4"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-practice-pair] [data-block-kind="exercise-table"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-bogi="true"]')?.getAttribute('data-sj-bogi-rest')).toBe('걷다')
    expect(container.querySelector('[data-sj-no-speaker="true"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-taped-photo="below"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-chain-part="left"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-chain-part="right"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-items]')).not.toBeNull()
    expect(container.querySelector('[data-sj-item]')).not.toBeNull()
    expect(container.querySelector('[data-sj-lines]')).not.toBeNull()
    expect(container.querySelector('[data-sj-picture]')).not.toBeNull()
    expect(container.querySelector('[data-sj-number]')).not.toBeNull()
    expect(container.querySelector('[data-sj-bank]')).not.toBeNull()

    const revOpener = container.querySelector('[data-sj-page="chapter-opener"]')
    expect(revOpener?.querySelector('[data-sj-footer]')).not.toBeNull()

    act(() => {
      root.unmount()
    })
    container.remove()
  })
})

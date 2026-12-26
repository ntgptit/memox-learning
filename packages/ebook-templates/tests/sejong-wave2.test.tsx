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
import { isSejongAppearance } from '../src/series/sejong/model/tokens.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { SEJONG_LAYOUT_DOCUMENT } from './layout/sejong-layout-document.ts'

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'w2-unit', revisionId: 'rev-1' },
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

describe('Sejong Wave 2 appearances, cell maps, and accessibility', () => {
  it('registers all 20 Wave 2 appearance tokens', () => {
    const tokens = [
      'sj-item-bank', 'sj-item-bank-color', 'sj-bank-two-color', 'sj-grid-letter',
      'sj-question-side', 'sj-picture-side', 'sj-options-row', 'sj-vocab-words',
      'sj-number-tiles', 'sj-attention-chips', 'sj-number-boxes', 'sj-between',
      'sj-expression-above', 'sj-question-bar', 'sj-order-pictures', 'sj-clock-table',
      'sj-day-table', 'sj-chat', 'sj-grid-chat', 'sj-match-many',
    ]
    for (const token of tokens) expect(isSejongAppearance(token)).toBe(true)
  })

  it('validates the synthetic layout document including Wave 2 pages', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(SEJONG_LAYOUT_DOCUMENT)
    expect(parsed.success).toBe(true)
  })

  it('maps sj-number-boxes cells by public blank size (xs:1, s:2, m:3) independently of acceptedAnswers', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const makeDoc = (answers: string[], size: 'xs' | 's' | 'm'): EbookChapterDocument => ({
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'nb-p', pageOrder: 1, pageLabel: '10', side: 'left', pageKind: 'practice',
        blocks: [{
          blockId: 'nb-b', kind: 'exercise-fill', appearance: 'sj-number-boxes', exerciseVersion: 1,
          payload: {
            prompt: '1. 쓰세요.', surface: 'sj-char-grid', columns: 2, wordBank: ['일', '이'],
            items: [{ itemId: 'nb-1', sourceLabel: '1)', prompt: '1', assetId: 'thumb', segments: [{ kind: 'blank', blankId: 'nb-1-b', acceptedAnswers: answers, size }] }],
          },
        }],
      }],
    })
    const htmlA = renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['일'], 's')} host={makeHost()} volume={volume} mode="crafted" />)
    const htmlB = renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['가나다라마'], 's')} host={makeHost()} volume={volume} mode="crafted" />)
    expect(htmlA).toBe(htmlB)
    expect(htmlA).toContain('data-sj-nb-span="2"')
    expect(renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['일'], 'xs')} host={makeHost()} volume={volume} mode="crafted" />)).toContain('data-sj-nb-span="1"')
    expect(renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['이십구'], 'm')} host={makeHost()} volume={volume} mode="crafted" />)).toContain('data-sj-nb-span="3"')
  })

  it('maps multi-blank segments with one-row map (xs:2, m:4) and sj-grid-chat segments vs lines maps', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'cg-p', pageOrder: 1, pageLabel: '11', side: 'right', pageKind: 'reading',
        blocks: [
          {
            blockId: 'mb-b', kind: 'exercise-fill', exerciseVersion: 1,
            payload: {
              prompt: '1. 쓰세요.', surface: 'sj-char-grid',
              items: [{
                itemId: 'mb-1', sourceLabel: '1)', prompt: '질문',
                segments: [
                  { kind: 'text', text: '저는 ' },
                  { kind: 'blank', blankId: 'mb-b1', acceptedAnswers: ['산책'], size: 'xs' },
                  { kind: 'text', text: '을 ' },
                  { kind: 'blank', blankId: 'mb-b2', acceptedAnswers: ['좋아해요'], size: 'm' },
                  { kind: 'text', text: '.' },
                ],
              }],
            },
          },
          {
            blockId: 'gc-b', kind: 'exercise-fill', appearance: 'sj-grid-chat', exerciseVersion: 1,
            payload: {
              prompt: '2. 쓰세요.', surface: 'sj-char-grid',
              items: [
                { itemId: 'gc-1', assetId: 'thumb', segments: [{ kind: 'text', text: '주말에 ' }, { kind: 'blank', blankId: 'gc-1-b', acceptedAnswers: ['만날까요'], size: 'm' }, { kind: 'text', text: '?' }] },
                { itemId: 'gc-2', assetId: 'thumb', lines: [{ lineId: 'gc-2a', segments: [{ kind: 'text', text: '친구도 ' }, { kind: 'blank', blankId: 'gc-2-b', acceptedAnswers: ['만나요'], size: 'm' }, { kind: 'text', text: '.' }] }] },
              ],
            },
          },
        ],
      }],
    }
    const html = renderToStaticMarkup(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    expect(html).toContain('--sj-b0-span:2')
    expect(html).toContain('--sj-b1-span:4')
    expect(html).toContain('data-sj-grid-chat-map="single"')
    expect(html).toContain('data-sj-grid-chat-map="multi"')
  })

  it('renders sj-chat sides, sj-order-pictures accessible token names, sj-bank-two-color blanks, and hidden sr-only numbers', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const host = makeHost()
    const wave2Doc: EbookChapterDocument = {
      ...SEJONG_LAYOUT_DOCUMENT,
      pages: SEJONG_LAYOUT_DOCUMENT.pages.filter((p) => Number(p.pageOrder) >= 15),
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(<EbookChapterRenderer document={wave2Doc} host={host} volume={volume} mode="crafted" />)
    })

    const chatItems = container.querySelectorAll('[data-sj-dialogue]')
    expect(chatItems.length).toBe(2)
    expect(chatItems[0]?.getAttribute('data-sj-chat-side')).toBe('right')
    expect(chatItems[1]?.getAttribute('data-sj-chat-side')).toBe('left')
    expect(chatItems[0]?.querySelector('.sj-dialogue-speaker')?.textContent).toBe('하늘')

    const orderTokens = container.querySelectorAll('[data-block-kind="exercise-order"][data-appearance="sj-order-pictures"] [data-order-tokens] button')
    expect(Array.from(orderTokens).map((b) => b.textContent?.trim())).toEqual(['①', '②', '③'])

    const twoColorInputs = container.querySelectorAll('[data-appearance="sj-bank-two-color"] input[data-ebook-blank]')
    expect(twoColorInputs[0]?.getAttribute('data-sj-blank-color')).toBe('a')
    expect(twoColorInputs[1]?.getAttribute('data-sj-blank-color')).toBe('b')

    const clockSrNums = container.querySelectorAll('[data-sj-clock-item="true"] .sr-only [data-sj-item-number]')
    expect(clockSrNums.length).toBe(3)
    const matchManySrNum = container.querySelector('[data-sj-match-many="true"] .sr-only [data-sj-item-number]')
    expect(matchManySrNum).not.toBeNull()

    await act(async () => { root.unmount() })
    container.remove()
  })
})

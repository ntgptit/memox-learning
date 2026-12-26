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
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { isSejongAppearance } from '../src/series/sejong/model/tokens.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'w3-unit', revisionId: 'rev-1' },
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

describe('Sejong Wave 3 appearances, widgets, and rules', () => {
  it('registers all 15 Wave 3 appearance tokens', () => {
    const tokens = [
      'sj-tip', 'sj-item-chips', 'sj-bank-rows', 'sj-numbered-pictures', 'sj-arrow-table',
      'sj-picture-strip', 'sj-choose-boxes', 'sj-body-map', 'sj-footnote', 'sj-order-gallery',
      'sj-order-slots', 'sj-ox-chips', 'sj-answer-box', 'sj-map-options', 'sj-order-words',
    ]
    for (const token of tokens) expect(isSejongAppearance(token)).toBe(true)
  })

  it('renders captions only on -cap visual option items and keeps data-sj-number on badges', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'cap-p', pageOrder: 1, pageLabel: '20', side: 'left', pageKind: 'listening',
        blocks: [{
          blockId: 'cap-b', kind: 'exercise-choice', appearance: 'sj-options-row', exerciseVersion: 1,
          payload: {
            prompt: '1. 고르세요.',
            items: [
              {
                itemId: 'i-1-cap', sourceLabel: '1)',
                options: [
                  { optionId: 'o1', label: '① 사과', assetId: 'apple' },
                  { optionId: 'o2', label: '② 배', assetId: 'pear' },
                  { optionId: 'o3', label: '③ 포도', assetId: 'grape' },
                ],
                correctOptionIds: ['o1'],
              },
              {
                itemId: 'i-2', sourceLabel: '2)',
                options: [
                  { optionId: 'o4', label: '① 사과', assetId: 'apple' },
                  { optionId: 'o5', label: '② 배', assetId: 'pear' },
                  { optionId: 'o6', label: '③ 포도', assetId: 'grape' },
                ],
                correctOptionIds: ['o4'],
              },
            ],
          },
        }],
      }],
    }
    const html = renderToStaticMarkup(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    expect(html).toContain('data-sj-caption=""')
    expect(html).toContain('data-sj-number=""')
    expect(html).toContain('1)')
    expect((html.match(/data-sj-caption=""/g) ?? []).length).toBe(3)
  })

  it('renders sj-choose-boxes with constant 3 boxes regardless of correctOptionIds', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const makeDoc = (correctOptionIds: string[]): EbookChapterDocument => ({
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'cb-p', pageOrder: 1, pageLabel: '21', side: 'right', pageKind: 'listening',
        blocks: [{
          blockId: 'cb-set', kind: 'exercise-set', exerciseVersion: 1,
          payload: {
            parts: [{
              partId: 'places', kind: 'exercise-choice', prompt: '어디에 가요?',
              payload: {
                items: [{
                  itemId: 'cb-1', multiple: true,
                  options: [
                    { optionId: 'a', label: '가' }, { optionId: 'b', label: '나' },
                    { optionId: 'c', label: '다' }, { optionId: 'd', label: '라' }, { optionId: 'e', label: '마' },
                  ],
                  correctOptionIds,
                }],
              },
            }],
          },
        }],
      }],
    })
    const htmlOne = renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['a'])} host={makeHost()} volume={volume} mode="crafted" />)
    const htmlThree = renderToStaticMarkup(<EbookChapterRenderer document={makeDoc(['a', 'b', 'c'])} host={makeHost()} volume={volume} mode="crafted" />)
    expect(htmlOne).toBe(htmlThree)
    expect((htmlOne.match(/data-sj-choose-box="/g) ?? []).length).toBe(3)
  })

  it('splits sj-bank-rows at leading dash and renders sj-tip, sj-footnote, and sj-body-map overlay', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'w3-p', pageOrder: 1, pageLabel: '22', side: 'left', pageKind: 'vocab',
        blocks: [
          { blockId: 'tip1', kind: 'page-note', appearance: 'sj-tip', payload: { tone: 'info', title: '참고', body: '• 첫째 줄\n• 둘째 줄' } },
          { blockId: 'fn1', kind: 'page-note', appearance: 'sj-footnote', payload: { tone: 'info', body: '* 참고 각주' } },
          { blockId: 'bm-pic', kind: 'illustration', frame: { frameId: 'bm-f', kind: 'sj-topic-card', label: '신체' }, payload: { assetId: 'body-cut', alt: '사람 그림' } },
          { blockId: 'bm-w', kind: 'vocab-grid', appearance: 'sj-body-map', frame: { frameId: 'bm-f', kind: 'sj-topic-card', label: '신체' }, payload: { columns: 1, entries: [{ vocabId: 'v-head', term: '머리' }] } },
          {
            blockId: 'br1', kind: 'exercise-fill', appearance: 'sj-bank-rows', exerciseVersion: 1,
            payload: {
              prompt: '1. 쓰세요.', wordBank: ['가다', '오다', '-고', '-지만'],
              items: [{ itemId: 'br-i1', sourceLabel: '1)', segments: [{ kind: 'blank', blankId: 'br-b1', acceptedAnswers: ['가다'] }] }],
            },
          },
        ],
      }],
    }
    const html = renderToStaticMarkup(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    expect(html).toContain('data-sj-note="sj-tip"')
    expect(html).toContain('data-sj-note="sj-footnote"')
    expect(html).toContain('data-sj-body-figure="true"')
    expect((html.match(/data-sj-body-part="/g) ?? []).length).toBe(7)
    expect(html).toContain('data-sj-bank-rows="split"')
    expect(html).toContain('sj-bank-row-2')
  })

  it('renders match blank with 빈칸, sj-map-options, sj-answer-box, sj-order-words, and sj-ox-chips', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [{
        pageId: 'w3-ex', pageOrder: 1, pageLabel: '23', side: 'right', pageKind: 'practice',
        blocks: [
          {
            blockId: 'm1', kind: 'exercise-match', exerciseVersion: 1,
            payload: {
              prompt: '1. 연결하세요.',
              leftItems: [{ itemId: 'ml1', sourceLabel: '1)', label: '오늘 ___에 가요.' }],
              rightOptions: [{ optionId: 'mr1', label: '① 학교' }],
              pairs: [{ itemId: 'ml1', optionId: 'mr1' }],
            },
          },
          {
            blockId: 'map1', kind: 'exercise-choice', appearance: 'sj-map-options', exerciseVersion: 1,
            payload: {
              prompt: '2. 고르세요.',
              items: [{ itemId: 'map-i1', assetId: 'map-img', options: [{ optionId: 'p1', label: '①' }, { optionId: 'p2', label: '②' }, { optionId: 'p3', label: '③' }, { optionId: 'p4', label: '④' }], correctOptionIds: ['p1'] }],
            },
          },
          {
            blockId: 'ab1', kind: 'exercise-choice', appearance: 'sj-answer-box', exerciseVersion: 1,
            payload: {
              prompt: '3. 고르세요.',
              items: [{ itemId: 'ab-i1', assetId: 'scene-cut', options: [{ optionId: 'a1', label: '① 버스', assetId: 'bus' }, { optionId: 'a2', label: '② 기차', assetId: 'train' }], correctOptionIds: ['a1'] }],
            },
          },
          {
            blockId: 'ow1', kind: 'exercise-order', appearance: 'sj-order-words', exerciseVersion: 1,
            payload: {
              prompt: '4. 쓰세요.',
              items: [{ itemId: 'ow-i1', assetId: 'pic', tokens: [{ optionId: 't1', text: '책을' }, { optionId: 't2', text: '읽어요' }, { optionId: 't3', text: '집에서' }], correctOrders: [['t3', 't1', 't2']] }],
            },
          },
          {
            blockId: 'ox1', kind: 'exercise-choice', appearance: 'sj-ox-chips', exerciseVersion: 1,
            payload: {
              prompt: '5. 고르세요.',
              items: [
                { itemId: 'ox-1', sourceLabel: '1)', prompt: '가다', choiceLayout: 'row', options: [{ optionId: 'o1', label: '○' }, { optionId: 'x1', label: '×' }], correctOptionIds: ['o1'] },
                { itemId: 'ox-2', sourceLabel: '2)', prompt: '오다', choiceLayout: 'row', options: [{ optionId: 'o2', label: '○' }, { optionId: 'x2', label: '×' }], correctOptionIds: ['x2'] },
                { itemId: 'ox-3', sourceLabel: '3)', prompt: '보다', choiceLayout: 'row', options: [{ optionId: 'o3', label: '○' }, { optionId: 'x3', label: '×' }], correctOptionIds: ['o3'] },
                { itemId: 'ox-4', sourceLabel: '4)', prompt: '자다', choiceLayout: 'row', options: [{ optionId: 'o4', label: '○' }, { optionId: 'x4', label: '×' }], correctOptionIds: ['x4'] },
              ],
            },
          },
        ],
      }],
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    })
    expect(container.querySelector('[data-sj-blank]')).not.toBeNull()
    expect(container.textContent).toContain('빈칸')
    expect(container.querySelector('[data-sj-map-options="true"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-answer-box="true"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-order-decorated="words"]')).not.toBeNull()
    expect(container.querySelector('[data-appearance="sj-ox-chips"]')?.getAttribute('data-sj-ox-count')).toBe('4')
    await act(async () => { root.unmount() })
    container.remove()
  })
})

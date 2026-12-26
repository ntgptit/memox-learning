// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { SEJONG_LAYOUT_DOCUMENT } from './layout/sejong-layout-document.ts'

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'r9-unit', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel, disabled }) => (
        <input value={value} aria-label={ariaLabel} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ),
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
    ...overrides,
  }
}

function charGridDoc(opts: { acceptedAnswers: string[]; size?: 'xs' | 's' | 'm' | 'l' }): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'sejong/1',
    pages: [
      {
        pageId: 'cg-page',
        pageOrder: 1,
        pageLabel: '10',
        side: 'right',
        pageKind: 'reading',
        blocks: [
          {
            blockId: 'cg-blk',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            payload: {
              prompt: '1. 답하세요.',
              surface: 'sj-char-grid',
              items: [
                {
                  itemId: 'cg-i1',
                  sourceLabel: '1)',
                  prompt: '어디에 가요?',
                  segments: [
                    { kind: 'text', text: '저는 ' },
                    { kind: 'blank', blankId: 'cg-b1', acceptedAnswers: opts.acceptedAnswers, ...(opts.size ? { size: opts.size } : {}) },
                    { kind: 'text', text: '에 가요.' },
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

describe('Sejong round 9 layout fixture schema', () => {
  it('validates the synthetic Sejong layout document against ebookChapterDocumentSchema', () => {
    expect(() => ebookChapterDocumentSchema.parse(SEJONG_LAYOUT_DOCUMENT)).not.toThrow()
  })
})

describe('Sejong round 9 writing-cell key independence', () => {
  it('produces identical markup before Check when only acceptedAnswers differs', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    expect(volume).not.toBeNull()
    const host = makeHost()
    const htmlShort = renderToStaticMarkup(
      <EbookChapterRenderer document={charGridDoc({ acceptedAnswers: ['하늘'], size: 'xs' })} host={host} volume={volume} mode="crafted" />,
    )
    const htmlLong = renderToStaticMarkup(
      <EbookChapterRenderer document={charGridDoc({ acceptedAnswers: ['은하수별자리'], size: 'xs' })} host={host} volume={volume} mode="crafted" />,
    )
    expect(htmlShort).toBe(htmlLong)
    expect(htmlShort).toContain('--sj-cg-span:2')
  })

  it('maps public blank size presets to cell counts and falls back to a normal blank when size is omitted', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const host = makeHost()
    const expected: ReadonlyArray<readonly ['xs' | 's' | 'm' | 'l', number]> = [
      ['xs', 2],
      ['s', 3],
      ['m', 4],
      ['l', 6],
    ]
    for (const [size, span] of expected) {
      const html = renderToStaticMarkup(
        <EbookChapterRenderer document={charGridDoc({ acceptedAnswers: ['하늘'], size })} host={host} volume={volume} mode="crafted" />,
      )
      expect(html, `size=${size}`).toContain(`--sj-cg-span:${String(span)}`)
    }
    const noSizeHtml = renderToStaticMarkup(
      <EbookChapterRenderer document={charGridDoc({ acceptedAnswers: ['은하수'] })} host={host} volume={volume} mode="crafted" />,
    )
    expect(noSizeHtml).not.toContain('sj-cg-grid')
    expect(noSizeHtml).toContain('data-ebook-blank')
  })
})

describe('Sejong round 9 match pair accessible description', () => {
  const matchDoc: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'sejong/1',
    pages: [
      {
        pageId: 'm-page',
        pageOrder: 1,
        pageLabel: '11',
        side: 'left',
        pageKind: 'practice',
        blocks: [
          {
            blockId: 'm-blk',
            kind: 'exercise-match',
            exerciseVersion: 1,
            payload: {
              prompt: '1. 연결하세요.',
              leftItems: [
                { itemId: 'l1', sourceLabel: '1)', label: '구름', given: true },
                { itemId: 'l2', sourceLabel: '2)', label: '우산' },
              ],
              rightOptions: [
                { optionId: 'r1', label: '① 하늘' },
                { optionId: 'r2', label: '② 비' },
                { optionId: 'r3', label: '③ 바람' },
              ],
              pairs: [
                { itemId: 'l1', optionId: 'r1' },
                { itemId: 'l2', optionId: 'r2' },
              ],
            },
          },
        ],
      },
    ],
  }

  it('announces restored learner and given pairs, updates on re-pair, and clears on unlink without using the key', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    let answers: Record<string, EbookAnswerState> = {
      'm-blk:l2': { value: { kind: 'match', optionId: 'r3' }, exerciseVersion: 1, checked: false },
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)

    const renderWithAnswers = () => {
      const host = makeHost({
        answers,
        t: (key, values) =>
          key === 'ebook.match.pairedAnnouncement'
            ? `Nối ${String(values?.left ?? '')} với ${String(values?.right ?? '')}.`
            : formatDefaultEbookMessage(key as EbookHostMessageKey, values),
        onAnswerChange: (ref, val) => {
          const k = `${ref.blockId}:${ref.itemId}`
          if (val === null) {
            const next = { ...answers }
            delete next[k]
            answers = next
          } else {
            answers = { ...answers, [k]: { value: val, exerciseVersion: ref.exerciseVersion, checked: false } }
          }
          renderWithAnswers()
        },
      })
      act(() => {
        root.render(<EbookChapterRenderer document={matchDoc} host={host} volume={volume} mode="crafted" />)
      })
    }

    renderWithAnswers()

    const leftBtn = (id: string) => container.querySelector(`[data-match-left="${id}"] button`) as HTMLButtonElement
    const rightBtn = (id: string) => container.querySelector(`[data-match-right="${id}"] button`) as HTMLButtonElement
    const descOf = (btn: HTMLButtonElement) => {
      const id = btn.getAttribute('aria-describedby')
      return id ? (container.querySelector(`#${CSS.escape(id)}`)?.textContent ?? null) : null
    }

    expect(descOf(leftBtn('l1'))).toBe('Nối 구름 với ① 하늘.')
    expect(descOf(leftBtn('l2'))).toBe('Nối 우산 với ③ 바람.')

    act(() => {
      leftBtn('l2').click()
    })
    act(() => {
      rightBtn('r2').click()
    })
    expect(descOf(leftBtn('l2'))).toBe('Nối 우산 với ② 비.')

    act(() => {
      leftBtn('l2').click()
    })
    act(() => {
      rightBtn('r2').click()
    })
    expect(leftBtn('l2').getAttribute('aria-describedby')).toBeNull()
    expect(container.querySelector('[data-match-pair-desc="l2"]')).toBeNull()

    act(() => {
      root.unmount()
    })
    container.remove()
  })
})

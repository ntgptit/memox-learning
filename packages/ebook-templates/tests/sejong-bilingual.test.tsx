import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  SEJONG_1_PROBE_DOCUMENT,
  SEJONG_1_PROBE_TRANSLATIONS_VI,
  SEJONG_1_REVIEW_PROBE_DOCUMENT,
} from '../fixtures/sejong-1-probe.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  findUnexpectedLocalizedText,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'bilingual-1', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled }) => (
        <button type="button" onClick={onClick} disabled={disabled}>
          {children}
        </button>
      ),
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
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
    showTranslation: true,
    translationLang: 'vi',
    translations: SEJONG_1_PROBE_TRANSLATIONS_VI,
    ...overrides,
  }
}

describe('Sejong bilingual print contract', () => {
  it.each(['crafted', 'reading'] as const)(
    'shows title, label, line, note, prompt glosses when switch is on and hides them when off (%s)',
    async (mode) => {
      const volume = await loadVolumeDefinition('sejong/1')

      const onView = render(
        <EbookChapterRenderer
          document={SEJONG_1_PROBE_DOCUMENT}
          host={makeHost({ showTranslation: true })}
          volume={volume}
          mode={mode}
        />,
      )
      const onText = onView.container.textContent
      expect(onText).toContain('Dạo bước ở Làng Sao')
      expect(onText).toContain('Mục tiêu bài học')
      expect(onText).toContain('Chúng tôi du lịch tới Xứ sở Sao.')
      expect(onText).toContain('Biểu thị phương hướng di chuyển.')
      expect(onText).toContain('Ý nghĩa')
      expect(onText).toContain('Hoàn thành chỗ trống.')
      expect(onText).toContain('Nối đúng địa điểm.')
      expect(onText).toContain('Bạn đi dạo ở đâu?')
      expect(onText).toContain('Xứ sở Sao')
      expect(onText).toContain('hòa quyện')

      const ktxParagraphs = [...onView.container.querySelectorAll('[data-paragraph="sjp-rp2"] p')].map((p) => p.textContent)
      expect(ktxParagraphs).toEqual(['KTX'])
      cleanup()

      const offView = render(
        <EbookChapterRenderer
          document={SEJONG_1_PROBE_DOCUMENT}
          host={makeHost({ showTranslation: false })}
          volume={volume}
          mode={mode}
        />,
      )
      const offText = offView.container.textContent
      expect(offText).not.toContain('Dạo bước ở Làng Sao')
      expect(offText).not.toContain('Mục tiêu bài học')
      expect(offText).not.toContain('Chúng tôi du lịch tới Xứ sở Sao.')
      expect(offText).not.toContain('Biểu thị phương hướng di chuyển.')
      expect(offText).not.toContain('Hoàn thành chỗ trống.')
      expect(offText).not.toContain('Bạn đi dạo ở đâu?')
      expect(offText).toContain('Xứ sở Sao')
      expect(offText).toContain('hòa quyện')
    },
  )

  it('shows a bodyless note translation even with switch off and suppresses tip title gloss', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-notes',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'front-matter',
          blocks: [
            { blockId: 'n-bodyless', kind: 'page-note', payload: { tone: 'info', title: '머리말' } },
            { blockId: 'n-tip', kind: 'page-note', payload: { tone: 'tip', title: '참고', body: '참고 내용입니다.' } },
          ],
        },
      ],
    }

    const host = makeHost({
      showTranslation: false,
      translations: {
        'block:n-bodyless': 'Lời nói đầu',
        'note:n-bodyless': 'Phần giới thiệu tiếng Việt luôn hiển thị.',
        'block:n-tip': 'Tham khảo',
        'note:n-tip': 'Nội dung tham khảo.',
      },
    })

    const off = render(<EbookChapterRenderer document={doc} host={host} volume={volume} mode="crafted" />)
    expect(off.container.textContent).toContain('Phần giới thiệu tiếng Việt luôn hiển thị.')
    expect(off.container.textContent).not.toContain('Lời nói đầu')
    expect(off.container.textContent).not.toContain('Tham khảo')
    cleanup()

    const on = render(<EbookChapterRenderer document={doc} host={{ ...host, showTranslation: true }} volume={volume} mode="crafted" />)
    expect(on.container.textContent).toContain('Lời nói đầu')
    expect(on.container.textContent).toContain('Nội dung tham khảo.')
    expect(on.container.textContent).not.toContain('Tham khảo')
  })

  it('withholds answer-leaking fill sentence gloss until locked and shows safe gap gloss immediately', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-fill',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'practice',
          blocks: [
            {
              blockId: 'f1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '빈칸을 채우세요.',
                items: [
                  { itemId: 'told', promptBefore: '파란', promptAfter: '을 봅니다.', acceptedAnswers: ['하늘'] },
                  {
                    itemId: 'safe',
                    segments: [
                      { kind: 'text', text: '바다에 ' },
                      { kind: 'blank', blankId: 'sb1', acceptedAnswers: ['배'] },
                      { kind: 'text', text: '가 떠 있습니다.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const translations = {
      'prompt:f1': 'Điền vào chỗ trống.',
      'item:told': 'Ngắm bầu trời xanh.',
      'item:safe': 'Trên biển có ___ đang trôi.',
    }

    const unlocked = render(
      <EbookChapterRenderer document={doc} host={makeHost({ translations })} volume={volume} mode="crafted" />,
    )
    expect(unlocked.container.textContent).toContain('Trên biển có ___ đang trôi.')
    expect(unlocked.container.textContent).not.toContain('Ngắm bầu trời xanh.')
    cleanup()

    const lockedAnswers: Record<string, EbookAnswerState> = {
      'f1:told': { value: { kind: 'text', value: '하늘' }, exerciseVersion: 1, checked: true },
    }
    const locked = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translations, answers: lockedAnswers })}
        volume={volume}
        mode="crafted"
      />,
    )
    expect(locked.container.textContent).toContain('Ngắm bầu trời xanh.')
  })

  it('keeps source documents free of Vietnamese text and flags Vietnamese diacritics via findUnexpectedLocalizedText', () => {
    expect(findUnexpectedLocalizedText(SEJONG_1_PROBE_DOCUMENT)).toEqual([])
    expect(findUnexpectedLocalizedText(SEJONG_1_REVIEW_PROBE_DOCUMENT)).toEqual([])

    const tainted: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-bad',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'vocab',
          blocks: [
            {
              blockId: 'b-bad',
              kind: 'page-note',
              payload: { tone: 'info', body: 'Tiếng Việt lẫn vào trang nguồn.' },
            },
          ],
        },
      ],
    }
    const issues = findUnexpectedLocalizedText(tainted)
    expect(issues.length).toBeGreaterThan(0)
    expect(issues[0]?.reason).toBe('vietnamese_diacritics')
  })
})

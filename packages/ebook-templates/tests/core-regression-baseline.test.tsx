import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, FALLBACK_READING_MARKER_CLASS, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'

afterEach(cleanup)

function makeHost(showTranslation = false): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-base', chapterId: 'ch-base', revisionId: 'rev-base' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ...rest }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={rest.ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, disabled, placeholder, ariaLabel }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} aria-label={ariaLabel} />
      ),
      Textarea: ({ value, onChange, disabled, placeholder, ariaLabel }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} aria-label={ariaLabel} />
      ),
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
    showTranslation,
    translations: { 'block:h-sec': 'Translated section' },
  }
}

function koreanGeneralProbeDocument(templateKey: string): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey,
    chapterAccent: 'primary',
    direction: 'ltr',
    pages: [
      {
        pageId: 'p-1',
        pageOrder: 1,
        pageLabel: '10',
        side: 'left',
        pageKind: 'exercise-page',
        blocks: [
          { blockId: 'h-sec', kind: 'section-heading', payload: { title: '읽기', level: 2 } },
          {
            blockId: 'c-choice',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: {
              prompt: '알맞은 것을 고르세요.',
              audioCue: { cueId: 'cue-1', assetId: null, trackKey: 'cd1-track-01', label: 'Track 01' },
              items: [
                {
                  itemId: 'c-choice-i1',
                  prompt: '질문 1',
                  options: [
                    { optionId: 'c-choice-o1', label: '① 보기 1' },
                    { optionId: 'c-choice-o2', label: '② 보기 2' },
                  ],
                  correctOptionIds: ['c-choice-o1'],
                },
              ],
            },
          },
          {
            blockId: 'n-right',
            kind: 'page-note',
            region: 'right-col',
            payload: { tone: 'info', title: '참고', body: '오른쪽 메모' },
          },
          {
            blockId: 'w-nb',
            kind: 'exercise-write',
            exerciseVersion: 1,
            payload: {
              surface: 'notebook',
              items: [{ itemId: 'w-nb-i1', prompt: '문장을 쓰세요.' }],
            },
          },
          {
            blockId: 'g-box',
            kind: 'glossary-box',
            payload: { title: '어휘', entries: [{ vocabId: 'v-1', term: '학교' }] },
          },
          {
            blockId: 's-drill',
            kind: 'speaking-drill',
            payload: {
              variant: 'memo-card',
              modelLines: [{ lineId: 's-l1', speaker: '가', text: '안녕하세요?' }],
              cuePairs: [{ itemId: 's-p1', chips: ['학생', '한국'] }],
            },
          },
          {
            blockId: 'a-id',
            kind: 'artifact-card',
            payload: { variant: 'id-card', title: '학생증', fields: [{ fieldId: 'f-1', label: '이름', value: '민수' }] },
          },
          {
            blockId: 'ch-screen',
            kind: 'chart',
            fallbackText: '차트',
            payload: {
              chartType: 'bar',
              title: '이용 현황',
              unit: '%',
              categories: [
                { categoryId: 'cat-1', label: 'A' },
                { categoryId: 'cat-2', label: 'B' },
              ],
              series: [{ seriesId: 'ser-1', label: '비율', values: [40, 60] }],
            },
          },
        ],
      },
    ],
  }
}

describe('Core v2 regression baseline: korean-general Books 1-3, 5, 6 & fallbackReadingKit (TEST-01)', () => {
  it('preserves Korean General series DOM contract, CSS hooks, sequential right-col and screen chart across the books of the series kit (book 4 has a kit of its own: book4-print-kit.test.tsx)', async () => {
    for (const num of [1, 2, 3, 5, 6]) {
      const key = `korean-general/book-${String(num)}`
      const volume = await loadVolumeDefinition(key)
      expect(volume, `${key} should load`).not.toBeNull()
      const { container, unmount } = render(
        <EbookChapterRenderer document={koreanGeneralProbeDocument(key)} host={makeHost(true)} volume={volume} mode="crafted" />,
      )
      expect(container.querySelector(`[data-book="${key}"]`)).not.toBeNull()
      expect(container.querySelector('.kg-paper')).not.toBeNull()
      expect(container.querySelector('[data-region-row]')).toBeNull()
      expect(container.querySelector('[data-region-aside]')).toBeNull()
      expect(container.querySelector('[data-block="n-right"][data-region="right-col"]')).not.toBeNull()
      expect(container.querySelector('[data-write-surface="notebook"].eb-notebook-surface')).not.toBeNull()
      expect(container.querySelector('.eb-glossary-surface')).not.toBeNull()
      expect(container.querySelector('.eb-memo-card')).not.toBeNull()
      expect(container.querySelector('.eb-artifact-banner')).not.toBeNull()
      expect(container.querySelector('.eb-audio-capsule')).not.toBeNull()
      expect(container.querySelector('[data-choice-layout="options-wrap"] .eb-choice-btn')).not.toBeNull()
      expect(container.querySelector('figure[data-chart="ch-screen"]')?.getAttribute('data-chart-style')).toBeNull()
      expect(container.querySelector('.kg-banner')?.textContent).toContain('Translated section')
      unmount()
    }
  })

  it('preserves Book 1 Unit 1 opener-shell hook', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-1')
    const { container } = render(
      <EbookChapterRenderer document={KOREAN_GENERAL_UNIT1_DOCUMENT} host={makeHost()} volume={volume} mode="crafted" />,
    )
    expect(container.querySelector('.kg-opener-shell')).not.toBeNull()
  })

  it('preserves fallbackReadingKit reading mode surface and omits crafted notebook wrapper', () => {
    const { container } = render(
      <EbookChapterRenderer document={koreanGeneralProbeDocument('korean-general/book-1')} host={makeHost(true)} volume={null} mode="reading" />,
    )
    expect(container.querySelector(`.${FALLBACK_READING_MARKER_CLASS}`)).not.toBeNull()
    expect(container.querySelector('[data-ebook-mode="reading"]')).not.toBeNull()
    expect(container.querySelector('.eb-notebook-surface')).toBeNull()
    expect(container.querySelector('[data-region-row]')).toBeNull()
  })
})

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createStackedPageLayout,
  defineEbookKit,
  EbookChapterRenderer,
  fallbackReadingKit,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-f', chapterId: 'ch-f', revisionId: 'rev-f' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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
    translations: {},
  }
}

describe('C2: blockBase.frame contiguous grouping and PageLayoutStrategy rendering', () => {
  it('validates contiguous frameId per page, rejects split frameId on the same page, and allows continuation across pages', () => {
    const valid: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b1',
              kind: 'section-heading',
              frame: { frameId: 'fr-compare', kind: 'compare', label: 'Compare' },
              payload: { title: '비교하기', level: 3 },
            },
            {
              blockId: 'b2',
              kind: 'page-note',
              frame: { frameId: 'fr-compare', kind: 'compare', column: 1 },
              payload: { tone: 'info', body: '왼쪽 내용' },
            },
            {
              blockId: 'b3',
              kind: 'page-note',
              frame: { frameId: 'fr-compare', kind: 'compare', column: 2 },
              payload: { tone: 'info', body: '오른쪽 내용' },
            },
          ],
        },
        {
          pageId: 'p2',
          pageOrder: 2,
          pageLabel: '13',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b4',
              kind: 'page-note',
              frame: { frameId: 'fr-compare', kind: 'compare', continued: true },
              payload: { tone: 'info', body: '이어지는 내용' },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(valid).success).toBe(true)

    const nonContiguous: EbookChapterDocument = {
      ...valid,
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b1',
              kind: 'page-note',
              frame: { frameId: 'fr-split', kind: 'note' },
              payload: { tone: 'info', body: '첫째' },
            },
            {
              blockId: 'b-mid',
              kind: 'divider',
              payload: { style: 'solid' },
            },
            {
              blockId: 'b2',
              kind: 'page-note',
              frame: { frameId: 'fr-split', kind: 'note' },
              payload: { tone: 'info', body: '둘째' },
            },
          ],
        },
      ],
    }
    const res = ebookChapterDocumentSchema.safeParse(nonContiguous)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues.some((issue) => issue.message.includes('adjacent'))).toBe(true)
    }
  })

  it('renders frames with role="group", accessible name, and 2-column layout in default reading mode', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '14',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'f-h',
              kind: 'section-heading',
              frame: { frameId: 'fr-1', kind: 'compare', label: 'A vs B' },
              payload: { title: '비교', level: 3 },
            },
            {
              blockId: 'f-c1',
              kind: 'page-note',
              frame: { frameId: 'fr-1', kind: 'compare', column: 1 },
              payload: { tone: 'info', body: '첫 번째 열' },
            },
            {
              blockId: 'f-c2',
              kind: 'page-note',
              frame: { frameId: 'fr-1', kind: 'compare', column: 2 },
              payload: { tone: 'info', body: '두 번째 열' },
            },
            {
              blockId: 'f-n2',
              kind: 'page-note',
              frame: { frameId: 'fr-2', kind: 'note', continued: true },
              payload: { tone: 'info', body: '다음 khung' },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />)
    const fr1 = container.querySelector('[data-frame-id="fr-1"]')
    expect(fr1).not.toBeNull()
    expect(fr1?.getAttribute('role')).toBe('group')
    expect(fr1?.getAttribute('aria-label')).toBe('A vs B')
    expect(fr1?.getAttribute('data-frame-kind')).toBe('compare')
    expect(fr1?.querySelector('[data-frame-column="1"]')?.textContent).toContain('첫 번째 열')
    expect(fr1?.querySelector('[data-frame-column="2"]')?.textContent).toContain('두 번째 열')

    const fr2 = container.querySelector('[data-frame-id="fr-2"]')
    expect(fr2?.getAttribute('role')).toBe('group')
    expect(fr2?.getAttribute('aria-label')).toBe('note')
    expect(fr2?.getAttribute('data-frame-continued')).toBe('true')
  })

  it('allows a kit PageLayoutStrategy to supply a custom renderFrame hook', () => {
    const customLayout = createStackedPageLayout({
      renderFrame: ({ frame, ariaLabel, children }) => (
        <section role="group" aria-label={ariaLabel} data-custom-frame={frame.kind}>
          {children}
        </section>
      ),
    })
    const kit = defineEbookKit({
      coreKit: fallbackReadingKit.coreKit,
      strategies: { ...fallbackReadingKit.strategies, pageLayout: customLayout },
    })
    const volume: EbookVolumeDefinition = {
      templateKey: 'test/frame-vol',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['page-note'],
      modes: ['crafted', 'reading'],
      kit,
    }
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'test/frame-vol',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b1',
              kind: 'page-note',
              frame: { frameId: 'fr-ex', kind: 'exercise', label: '연습' },
              payload: { tone: 'info', body: '내용' },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    const customEl = container.querySelector('[data-custom-frame="exercise"]')
    expect(customEl).not.toBeNull()
    expect(customEl?.getAttribute('aria-label')).toBe('연습')
  })
})

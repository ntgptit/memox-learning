import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectPageMaterialBlocks,
  ebookChapterDocumentSchema,
  gradeExerciseBlock,
  type EbookChapterDocument,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-14', chapterId: 'ch-14', revisionId: 'rev-14' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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
    translationLang: 'en',
    translations: {},
    ...overrides,
  }
}

describe('C14: block-level materialBlockIds and labeled-diagram appearance=numbers + hotspots[].marker', () => {
  it('renders shared material once, after prompt and wordBank and before items, and renders labeled-diagram appearance=numbers with marker and verbatim aria-label in KGIU kit', async () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '190',
          pageKind: 'practice',
          blocks: [
            {
              blockId: 'mat-diag',
              kind: 'labeled-diagram',
              appearance: 'numbers',
              frame: { frameId: 'f-ex', kind: 'exercise' },
              payload: {
                assetId: 'img-park',
                alt: '공원 그림',
                hotspots: [
                  { itemId: 'hs-1', label: '왼쪽 1', marker: '1', x: 20, y: 30 },
                  { itemId: 'hs-2', label: '오른쪽 1', marker: '1', x: 75, y: 30 },
                  { itemId: 'hs-3', label: '그림 3', x: 50, y: 80 },
                ],
              },
            },
            {
              blockId: 'ex-fill-1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-ex', kind: 'exercise' },
              payload: {
                prompt: '그림을 보고 빈칸을 채우세요.',
                wordBank: ['먹다', '마시다'],
                materialBlockIds: ['mat-diag'],
                items: [
                  {
                    itemId: 'q1',
                    promptBefore: '친구가 물을 ',
                    acceptedAnswers: ['마셔요'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />,
    )

    // Material block renders ONCE (inside the exercise, not standalone on the page)
    const matNodes = container.querySelectorAll('[data-block="mat-diag"]')
    expect(matNodes.length).toBe(1)
    expect(matNodes[0]?.hasAttribute('data-material')).toBe(true)

    // Order inside exercise: prompt -> wordBank -> material -> items
    const exEl = container.querySelector('[data-block="ex-fill-1"]')!
    const html = exEl.innerHTML
    const idxPrompt = html.indexOf('그림을 보고 빈칸을 채우세요.')
    const idxWordBank = html.indexOf('먹다')
    const idxMaterial = html.indexOf('data-block="mat-diag"')
    const idxItem = html.indexOf('친구가 물을')
    expect(idxPrompt).toBeGreaterThan(-1)
    expect(idxWordBank).toBeGreaterThan(idxPrompt)
    expect(idxMaterial).toBeGreaterThan(idxWordBank)
    expect(idxItem).toBeGreaterThan(idxMaterial)

    // KGIU kit handles labeled-diagram appearance=numbers: pins show marker (fallback idx+1), aria-label uses verbatim label, no hotspot chip list
    const kgiuVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    expect(kgiuVol).not.toBeNull()
    const { container: crafted } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={kgiuVol} mode="crafted" />,
    )
    const craftedMat = crafted.querySelector('[data-block="mat-diag"]')!
    const pins = craftedMat.querySelectorAll('[data-diagram-pin]')
    expect(pins.length).toBe(3)
    expect(pins[0]?.textContent).toBe('1')
    expect(pins[0]?.getAttribute('aria-label')).toBe('왼쪽 1')
    expect(pins[1]?.textContent).toBe('1')
    expect(pins[1]?.getAttribute('aria-label')).toBe('오른쪽 1')
    expect(pins[2]?.textContent).toBe('3')
    expect(pins[2]?.getAttribute('aria-label')).toBe('그림 3')
    expect(craftedMat.textContent).not.toContain('왼쪽 1')
    expect(craftedMat.textContent).not.toContain('오른쪽 1')
  })

  it('marks exercise items unavailable_media when a block-level materialBlockIds image is missing', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '191',
          pageKind: 'practice',
          blocks: [
            {
              blockId: 'mat-img',
              kind: 'illustration',
              payload: { assetId: 'img-shared-1', alt: '공유 그림' },
            },
            {
              blockId: 'ex-choice-1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '맞는 것을 고르세요.',
                materialBlockIds: ['mat-img'],
                items: [
                  {
                    itemId: 'c1',
                    options: [
                      { optionId: 'o1', label: '① 가' },
                      { optionId: 'o2', label: '② 나' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    const materials = collectPageMaterialBlocks(doc.pages[0]!)
    const exBlock = doc.pages[0]!.blocks[1] as EbookExerciseBlock

    const missing = gradeExerciseBlock(
      exBlock,
      { c1: { kind: 'choice', optionIds: ['o1'] } },
      { availableMediaAssetIds: new Set(), materialBlocksById: materials },
    )
    expect(missing.items[0]?.status).toBe('unavailable_media')
    expect(missing.unavailableMediaCount).toBe(1)

    const present = gradeExerciseBlock(
      exBlock,
      { c1: { kind: 'choice', optionIds: ['o1'] } },
      { availableMediaAssetIds: new Set(['img-shared-1']), materialBlocksById: materials },
    )
    expect(present.items[0]?.status).toBe('correct')
    expect(present.unavailableMediaCount).toBe(0)
  })

  it('rejects invalid block-level materialBlockIds placement, cross-frame refs, unsupported kinds, and marker > 4 chars', () => {
    const makePage = (blocks: unknown[]): EbookChapterDocument =>
      ({
        schemaVersion: 1,
        templateKey: 'korean-grammar-in-use/beginner',
        pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '192', pageKind: 'practice', blocks }],
      }) as EbookChapterDocument

    // Material AFTER exercise -> rejected
    const afterExercise = makePage([
      {
        blockId: 'ex-1',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: { materialBlockIds: ['mat-1'], items: [{ itemId: 'q1', promptBefore: '가', acceptedAnswers: ['나'] }] },
      },
      { blockId: 'mat-1', kind: 'illustration', payload: { assetId: 'img-1', alt: '그림' } },
    ])
    expect(ebookChapterDocumentSchema.safeParse(afterExercise).success).toBe(false)

    // Material separated by another block -> rejected
    const notAdjacent = makePage([
      { blockId: 'mat-1', kind: 'illustration', payload: { assetId: 'img-1', alt: '그림' } },
      { blockId: 'note-mid', kind: 'page-note', payload: { tone: 'info', body: '중간' } },
      {
        blockId: 'ex-1',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: { materialBlockIds: ['mat-1'], items: [{ itemId: 'q1', promptBefore: '가', acceptedAnswers: ['나'] }] },
      },
    ])
    expect(ebookChapterDocumentSchema.safeParse(notAdjacent).success).toBe(false)

    // Material in a different frame -> rejected
    const differentFrame = makePage([
      { blockId: 'mat-1', kind: 'illustration', frame: { frameId: 'f1', kind: 'box' }, payload: { assetId: 'img-1', alt: '그림' } },
      {
        blockId: 'ex-1',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        frame: { frameId: 'f2', kind: 'box' },
        payload: { materialBlockIds: ['mat-1'], items: [{ itemId: 'q1', promptBefore: '가', acceptedAnswers: ['나'] }] },
      },
    ])
    expect(ebookChapterDocumentSchema.safeParse(differentFrame).success).toBe(false)

    // Unsupported block kind (page-note) -> rejected
    const badKind = makePage([
      { blockId: 'mat-note', kind: 'page-note', payload: { tone: 'info', body: '참고' } },
      {
        blockId: 'ex-1',
        kind: 'exercise-fill',
        exerciseVersion: 1,
        payload: { materialBlockIds: ['mat-note'], items: [{ itemId: 'q1', promptBefore: '가', acceptedAnswers: ['나'] }] },
      },
    ])
    expect(ebookChapterDocumentSchema.safeParse(badKind).success).toBe(false)

    // Hotspot marker > 4 chars -> rejected
    const longMarker = makePage([
      {
        blockId: 'diag-bad',
        kind: 'labeled-diagram',
        appearance: 'numbers',
        payload: {
          assetId: 'img-1',
          alt: '그림',
          hotspots: [{ itemId: 'hs-1', label: '그림 1', marker: '12345', x: 50, y: 50 }],
        },
      },
    ])
    expect(ebookChapterDocumentSchema.safeParse(longMarker).success).toBe(false)
  })
})

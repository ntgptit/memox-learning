import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectImplicitArtifactMaterialPairs,
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  translationKey,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-589', chapterId: 'ch-589', revisionId: 'rev-589' },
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

describe('C5, C8, C9: large exercise media, alt, choice lines/correction, implicit dialogue guard, match sourceLabel/labelHidden', () => {
  it('validates mediaSize=large, items[].alt requiring assetId, choice lines/correction, and match labelHidden requiring picture', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '30',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'ex-ch',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                mediaSize: 'large',
                items: [
                  {
                    itemId: 'q1',
                    assetId: 'img-q1',
                    alt: '도서관 그림',
                    lines: [
                      { lineId: 'q1-l1', speaker: '가', text: '어디에 가요?' },
                      { lineId: 'q1-l2', speaker: '나', text: '도서관에 가요.' },
                    ],
                    options: [
                      { optionId: 'o1', label: '○' },
                      { optionId: 'o2', label: '×' },
                    ],
                    correctOptionIds: ['o2'],
                    correction: '도서관**에서** 공부해요.',
                  },
                ],
              },
            },
            {
              blockId: 'ex-m',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                mediaSize: 'large',
                leftItems: [
                  { itemId: 'm1', sourceLabel: '①', label: '사과 그림', labelHidden: true, assetId: 'img-apple', alt: '빨간 사과' },
                  { itemId: 'm2', sourceLabel: '②', label: '우유 그림', labelHidden: true, assetId: 'img-milk', alt: '흰 우유' },
                ],
                rightOptions: [
                  { optionId: 'ro1', label: 'ⓐ 사과', labelHidden: true, assetId: 'img-r1', alt: '사과 사진' },
                  { optionId: 'ro2', label: 'ⓑ 우유', labelHidden: true, assetId: 'img-r2', alt: '우유 사진' },
                ],
                pairs: [
                  { itemId: 'm1', optionId: 'ro1' },
                  { itemId: 'm2', optionId: 'ro2' },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(expect.arrayContaining([translationKey.line('q1-l1'), translationKey.line('q1-l2')]))

    // alt without assetId rejected
    const badAlt = structuredClone(doc)
    delete (badAlt.pages[0]!.blocks[0] as { payload: { items: Array<Record<string, unknown>> } }).payload.items[0]!.assetId
    expect(ebookChapterDocumentSchema.safeParse(badAlt).success).toBe(false)

    // labelHidden without assetId/flagCode rejected
    const badHidden = structuredClone(doc)
    delete (badHidden.pages[0]!.blocks[1] as { payload: { leftItems: Array<Record<string, unknown>> } }).payload.leftItems[0]!.assetId
    delete (badHidden.pages[0]!.blocks[1] as { payload: { leftItems: Array<Record<string, unknown>> } }).payload.leftItems[0]!.alt
    expect(ebookChapterDocumentSchema.safeParse(badHidden).success).toBe(false)
  })

  it('does NOT absorb a preceding dialogue into an exercise-choice item that has lines (O N-8)', () => {
    const blocks: EbookChapterDocument['pages'][number]['blocks'] = [
      {
        blockId: 'prev-d',
        kind: 'dialogue',
        payload: {
          speakers: [{ speakerId: 'a', name: '민수' }],
          lines: [{ lineId: 'pd-1', speakerId: 'a', text: '앞 대화' }],
        },
      },
      {
        blockId: 'ch-with-lines',
        kind: 'exercise-choice',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'q1',
              lines: [
                { lineId: 'ql-1', speaker: '가', text: '질문입니다.' },
                { lineId: 'ql-2', speaker: '나', text: '대답입니다.' },
              ],
              options: [
                { optionId: 'o1', label: '① 맞아요' },
                { optionId: 'o2', label: '② 틀려요' },
              ],
              correctOptionIds: ['o1'],
            },
          ],
        },
      },
    ]

    const pairs = collectImplicitArtifactMaterialPairs(blocks)
    expect(pairs.materialBlocks.size).toBe(0)
    expect(pairs.materialIdsByExerciseId.has('ch-with-lines')).toBe(false)
  })

  it('renders large media with alt, choice lines, correction only after check, and match sourceLabel/labelHidden', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '31',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'ex-ch',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                mediaSize: 'large',
                items: [
                  {
                    itemId: 'q1',
                    assetId: 'img-q1',
                    alt: '교실 그림',
                    lines: [
                      { lineId: 'q1-l1', speaker: '가', text: '여기가 어디예요?' },
                      { lineId: 'q1-l2', speaker: '나', text: '교실이에요.' },
                    ],
                    options: [
                      { optionId: 'o1', label: '○' },
                      { optionId: 'o2', label: '×' },
                    ],
                    correctOptionIds: ['o1'],
                    correction: '바른 문장: 교실**이에요**.',
                  },
                ],
              },
            },
            {
              blockId: 'ex-m',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                mediaSize: 'large',
                leftItems: [
                  { itemId: 'm1', sourceLabel: '①', label: '사과', labelHidden: true, assetId: 'img-apple', alt: '빨간 사과' },
                  { itemId: 'm2', sourceLabel: '②', label: '우유', assetId: 'img-milk', alt: '흰 우유' },
                ],
                rightOptions: [
                  { optionId: 'ro1', label: 'ⓐ 사과', labelHidden: true, assetId: 'img-r1', alt: '사과 그림' },
                  { optionId: 'ro2', label: 'ⓑ 우유', assetId: 'img-r2', alt: '우유 그림' },
                ],
                pairs: [
                  { itemId: 'm1', optionId: 'ro1' },
                  { itemId: 'm2', optionId: 'ro2' },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({ translations: { 'line:q1-l1': 'Where is this?' } })
    const { container, rerender } = render(<EbookChapterRenderer document={doc} host={host} volume={null} mode="reading" />)

    // Large image uses data-media-size="large" and alt
    const q1Img = container.querySelector('[data-block="ex-ch"] img[data-media-size="large"]')
    expect(q1Img?.getAttribute('alt')).toBe('교실 그림')
    // Choice lines rendered with translation
    expect(container.querySelector('[data-block="ex-ch"]')?.textContent).toContain('여기가 어디예요?')
    expect(container.querySelector('[data-block="ex-ch"]')?.textContent).toContain('Where is this?')
    // Correction is HIDDEN before check
    expect(container.querySelector('[data-choice-correction="q1"]')).toBeNull()

    // Match left item 1 has sourceLabel ① and sr-only hidden label
    const matchRows = container.querySelectorAll('[data-block="ex-m"] [data-match-row]')
    expect(matchRows[0]?.textContent).toContain('①')
    expect(matchRows[0]?.querySelector('.sr-only')?.textContent).toBe('사과')
    expect(matchRows[0]?.querySelector('img[data-media-size="large"]')?.getAttribute('alt')).toBe('빨간 사과')
    // Right option 1 hides visible caption text while right option 2 shows it
    const legendOpts = container.querySelectorAll('[data-block="ex-m"] [data-legend-option]')
    expect(legendOpts[0]?.textContent?.trim()).toBe('ⓐ')
    expect(legendOpts[0]?.querySelector('img')?.getAttribute('alt')).toBe('사과 그림')
    expect(legendOpts[1]?.textContent).toContain('우유')

    // After check, correction appears with rendered inline emphasis
    const checkedHost = makeHost({
      answers: {
        'ex-ch:q1': { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1, checked: true },
      },
    })
    rerender(<EbookChapterRenderer document={doc} host={checkedHost} volume={null} mode="reading" />)
    const correction = container.querySelector('[data-choice-correction="q1"]')
    expect(correction).not.toBeNull()
    expect(correction?.querySelector('strong')?.textContent).toBe('이에요')
  })

  it('does not require row line: key when cue-table row cells use non-empty lines (both lines-only and mixed rows)', () => {
    const doc = ebookChapterDocumentSchema.parse({
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-cmp',
          pageOrder: 1,
          pageLabel: '237',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'tbl-cmp',
              kind: 'cue-table',
              appearance: 'compare-table',
              payload: {
                headers: ['A형', 'B형'],
                rows: [
                  {
                    lineId: 'r-lines-only',
                    cells: [
                      { text: '', lines: [{ lineId: 'cl-a1', text: '왼쪽 문장입니다.' }] },
                      { text: '', lines: [{ lineId: 'cl-b1', text: '오른쪽 문장입니다.' }] },
                    ],
                  },
                  {
                    lineId: 'r-mixed',
                    cells: [
                      '단순 라벨',
                      { text: '', lines: [{ lineId: 'cl-m1', text: '혼합 행 문장입니다.' }] },
                    ],
                  },
                  {
                    lineId: 'r-plain',
                    cells: ['평범한 셀', '설명 셀'],
                  },
                ],
              },
            },
          ],
        },
      ],
    })

    const keys = extractTranslationKeys(doc)
    expect(keys).not.toContain('line:r-lines-only')
    expect(keys).toContain('line:cl-a1')
    expect(keys).toContain('line:cl-b1')
    expect(keys).not.toContain('line:r-mixed')
    expect(keys).toContain('line:cl-m1')
    expect(keys).toContain('line:r-plain')
  })
})

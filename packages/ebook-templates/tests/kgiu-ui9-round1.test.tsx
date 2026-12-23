// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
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
    sessionContext: { ebookId: 'kgiu-ui9', chapterId: 'u-ui9', revisionId: 'rev-1' },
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

describe('UI-9 Round 1 (K26-K34)', () => {
  it('K26: renders item-source prompt in framed white source box above the numbered answer row', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k26',
        pageOrder: 1,
        pageLabel: '1',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'f-k26',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'item-source',
            fallbackText: 'k26',
            payload: {
              prompt: '1. 다음 글을 읽고 완성하십시오.',
              items: [
                {
                  itemId: 'i1',
                  sourceLabel: '(1)',
                  prompt: '오늘은 하늘이 맑아서 기분이 참 좋습니다.\n산책을 나갔습니다.',
                  segments: [
                    { kind: 'text', text: '하늘이 ' },
                    { kind: 'blank', blankId: 'b1', acceptedAnswers: ['맑아서'] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={vol!} host={makeHost()} mode="crafted" />)
    const sourceBox = container.querySelector('[data-kgiu-item-source="true"]')
    const numRow = container.querySelector('[data-numbered-row]')
    expect(sourceBox).not.toBeNull()
    expect(numRow).not.toBeNull()
    expect(sourceBox!.contains(numRow!)).toBe(false)
    expect(sourceBox!.textContent).toContain('오늘은 하늘이 맑아서')
  })

  it('K27: renders item-box wrapping each item with left header when numbered and centered header when unnumbered', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k27',
        pageOrder: 1,
        pageLabel: '2',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'f-k27',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'item-box',
            fallbackText: 'k27',
            payload: {
              prompt: '1. 다음 글을 완성하십시오.',
              items: [
                {
                  itemId: 'i-named',
                  sourceLabel: '(1)',
                  prompt: '민수',
                  segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['좋아요'], size: 'line' }],
                },
                {
                  itemId: 'i-article',
                  prompt: '새로운 도서관 개관 안내\n주말에도 열립니다',
                  segments: [
                    { kind: 'text', text: '도서관이 새로 ' },
                    { kind: 'blank', blankId: 'b2', label: '(1)', acceptedAnswers: ['열렸습니다'] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={vol!} host={makeHost()} mode="crafted" />)
    const boxes = container.querySelectorAll('[data-kgiu-item-box]')
    expect(boxes).toHaveLength(2)
    expect(boxes[0]!.querySelector('[data-kgiu-item-headline="left"]')?.textContent).toContain('민수')
    expect(boxes[0]!.querySelector('[data-numbered-row]')).not.toBeNull()
    expect(boxes[1]!.querySelector('[data-kgiu-item-headline="centered"]')?.textContent).toContain('새로운 도서관')
  })

  it('K28: renders default items[].prompt as flush-left headline above the numbered row', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k28',
        pageOrder: 1,
        pageLabel: '3',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'f-k28',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            fallbackText: 'k28',
            payload: {
              prompt: '1. 문장을 완성하십시오.',
              items: [
                {
                  itemId: 'i1',
                  sourceLabel: '(1)',
                  prompt: '아침 운동 습관의 장점',
                  segments: [
                    { kind: 'text', text: '매일 ' },
                    { kind: 'blank', blankId: 'b1', acceptedAnswers: ['달립니다'] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={vol!} host={makeHost()} mode="crafted" />)
    const headline = container.querySelector('[data-kgiu-item-headline="left"]')
    const row = container.querySelector('[data-numbered-row]')
    expect(headline).not.toBeNull()
    expect(row).not.toBeNull()
    expect(row!.contains(headline!)).toBe(false)
    expect(headline!.textContent).toContain('아침 운동 습관의 장점')
  })

  it('K29: renders grey stem outside answer on chapter-test fill and inside stem for appearance stem-box with aligned 가/나', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k29',
        pageOrder: 1,
        pageLabel: '4',
        pageKind: 'chapter-test',
        blocks: [
          {
            blockId: 'f-out',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            fallbackText: 'k29-out',
            payload: {
              prompt: '1. 바르게 고치십시오.',
              items: [
                {
                  itemId: 'o1',
                  sourceLabel: '5',
                  prompt: '가 오늘 날씨 어때요?\n나 맑고 시원해요.',
                  segments: [{ kind: 'blank', blankId: 'bo1', acceptedAnswers: ['맑고'] }],
                },
              ],
            },
          },
          {
            blockId: 'f-in',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'stem-box',
            fallbackText: 'k29-in',
            payload: {
              prompt: '2. 빈칸을 채우십시오.',
              items: [
                {
                  itemId: 's1',
                  sourceLabel: '6',
                  lines: [
                    { lineId: 'l1', speaker: '가', segments: [{ kind: 'text', text: '어디 가요?' }] },
                    { lineId: 'l2', speaker: '나', segments: [{ kind: 'blank', blankId: 'bs1', acceptedAnswers: ['집에 가요'] }] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={vol!} host={makeHost()} mode="crafted" />)
    const outStem = container.querySelector('[data-fill-stem-box="outside"]')
    expect(outStem).not.toBeNull()
    expect(outStem!.querySelector('[data-kgiu-dialogue-turns="true"]')).not.toBeNull()
    expect(outStem!.querySelector('input')).toBeNull()

    const inStem = container.querySelector('[data-fill-stem-box="true"]')
    expect(inStem).not.toBeNull()
    expect(inStem!.querySelector('input')).not.toBeNull()
  })

  it('K30: uses ⓐⓑⓒ for Beginner/Intermediate and ㉠㉡㉢ for Advanced exercise-match', async () => {
    const beg = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const adv = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const makeMatchPage = (): EbookChapterDocument['pages'] => [
      {
        pageId: 'p-k30',
        pageOrder: 1,
        pageLabel: '5',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'm1',
            kind: 'exercise-match',
            exerciseVersion: 1,
            fallbackText: 'match',
            payload: {
              prompt: '연결하십시오.',
              leftItems: [
                { itemId: 'l1', label: '사과' },
                { itemId: 'l2', label: '바나나' },
              ],
              rightOptions: [
                { optionId: 'r1', label: '노란색' },
                { optionId: 'r2', label: '빨간색' },
              ],
              pairs: [
                { itemId: 'l1', optionId: 'r2' },
                { itemId: 'l2', optionId: 'r1' },
              ],
            },
          },
        ],
      },
    ]

    const begRender = render(
      <EbookChapterRenderer document={makeDoc('korean-grammar-in-use/beginner', makeMatchPage())} volume={beg!} host={makeHost()} mode="crafted" />,
    )
    const begBadges = [...begRender.container.querySelectorAll('.kgiu-match-alpha')].map((el) => el.textContent)
    expect(begBadges).toEqual(['ⓐ', 'ⓑ'])

    cleanup()

    const advRender = render(
      <EbookChapterRenderer document={makeDoc('korean-grammar-in-use/advanced', makeMatchPage())} volume={adv!} host={makeHost()} mode="crafted" />,
    )
    const advBadges = [...advRender.container.querySelectorAll('.kgiu-match-alpha')].map((el) => el.textContent)
    expect(advBadges).toEqual(['㉠', '㉡'])
  })

  it('K31: forces 1-column layout and aligned 가/나 turns for multiline dialogue choice options', async () => {
    const inter = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc = makeDoc('korean-grammar-in-use/intermediate', [
      {
        pageId: 'p-k31',
        pageOrder: 1,
        pageLabel: '6',
        pageKind: 'chapter-test',
        blocks: [
          {
            blockId: 'c-k31',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            fallbackText: 'choice',
            payload: {
              prompt: '알맞은 대화를 고르십시오.',
              items: [
                {
                  itemId: 'q1',
                  options: [
                    { optionId: 'a', label: '가 어디 가요?\n나 집에 가요.' },
                    { optionId: 'b', label: '가: 뭐 해요?\n나: 책을 읽어요.' },
                  ],
                  correctOptionIds: ['a'],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={inter!} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-choice-layout="kgiu-1col"]')).not.toBeNull()
    const multiOpts = container.querySelectorAll('[data-choice-multiline="true"]')
    expect(multiOpts).toHaveLength(2)
    expect(multiOpts[0]!.querySelectorAll('.kgiu-turn-speaker').length).toBe(2)
    expect(multiOpts[1]!.querySelectorAll('.kgiu-turn-speaker').length).toBe(2)
  })

  it('K32 & K33: renders picture-left without groups, itemHint under itemMedia, and merged 2-column leading 보기 box', async () => {
    const beg = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc = makeDoc('korean-grammar-in-use/beginner', [
      {
        pageId: 'p-k32-k33',
        pageOrder: 1,
        pageLabel: '7',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'mat-pic',
            kind: 'illustration',
            fallbackText: 'scene',
            payload: { assetId: 'img-scene', alt: 'Scene picture' },
          },
          {
            blockId: 'f-k32',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            appearance: 'picture-left',
            fallbackText: 'k32',
            payload: {
              prompt: 'Look at the picture.',
              materialBlockIds: ['mat-pic'],
              items: [
                {
                  itemId: 'bogi-1',
                  sourceLabel: '보기',
                  assetId: 'img-1',
                  hint: '(가다)',
                  lines: [
                    { lineId: 'l1', speaker: 'A', segments: [{ kind: 'text', text: '어디에 ' }, { kind: 'blank', blankId: 'g1', acceptedAnswers: ['갑니까?'], given: true }] },
                    { lineId: 'l2', speaker: 'B', segments: [{ kind: 'blank', blankId: 'g2', acceptedAnswers: ['집에 갑니다.'], given: true }] },
                  ],
                },
                {
                  itemId: 'bogi-2',
                  sourceLabel: '보기',
                  assetId: 'img-2',
                  hint: '(먹다)',
                  lines: [
                    { lineId: 'l3', speaker: 'A', segments: [{ kind: 'text', text: '뭐 ' }, { kind: 'blank', blankId: 'g3', acceptedAnswers: ['먹습니까?'], given: true }] },
                    { lineId: 'l4', speaker: 'B', segments: [{ kind: 'blank', blankId: 'g4', acceptedAnswers: ['빵을 먹습니다.'], given: true }] },
                  ],
                },
                {
                  itemId: 'q1',
                  assetId: 'img-3',
                  hint: '(읽다)',
                  lines: [
                    { lineId: 'l5', speaker: 'A', segments: [{ kind: 'text', text: '책을 ' }, { kind: 'blank', blankId: 'b1', acceptedAnswers: ['읽습니까?'] }] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ])
    const { container } = render(<EbookChapterRenderer document={doc} volume={beg!} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-picture-left="true"]')).not.toBeNull()
    const mergedBogi = container.querySelector('[data-bogi-merged="true"]')
    expect(mergedBogi).not.toBeNull()
    expect(mergedBogi!.querySelectorAll('[data-bogi-merged-col]')).toHaveLength(2)
    const mediaHintRows = container.querySelectorAll('[data-kgiu-media-hint-row="true"]')
    expect(mediaHintRows).toHaveLength(3)
    expect(mediaHintRows[2]!.querySelector('.kgiu-item-media-hint')?.textContent).toContain('(읽다)')
  })

  it('K34: accepts reading-passage, dialogue, and artifact-card in materialBlockIds and rejects unsupported kinds', () => {
    const validDoc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k34',
        pageOrder: 1,
        pageLabel: '8',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'rp1',
            kind: 'reading-passage',
            fallbackText: 'passage',
            payload: { paragraphs: [{ lineId: 'p1', text: '짧은 글입니다.' }] },
          },
          {
            blockId: 'dl1',
            kind: 'dialogue',
            fallbackText: 'dialogue',
            payload: {
              speakers: [{ speakerId: 'a', name: '가' }],
              lines: [{ lineId: 't1', speakerId: 'a', text: '안녕하세요?' }],
            },
          },
          {
            blockId: 'ac1',
            kind: 'artifact-card',
            fallbackText: 'card',
            payload: { variant: 'memo', lines: [{ lineId: 'm1', text: '메모 내용' }] },
          },
          {
            blockId: 'f1',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            fallbackText: 'fill',
            payload: {
              prompt: '글을 읽고 쓰십시오.',
              materialBlockIds: ['rp1', 'dl1', 'ac1'],
              items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['네'] }] }],
            },
          },
        ],
      },
    ])
    expect(() => ebookChapterDocumentSchema.parse(validDoc)).not.toThrow()

    const invalidDoc = makeDoc('korean-grammar-in-use/advanced', [
      {
        pageId: 'p-k34-bad',
        pageOrder: 1,
        pageLabel: '9',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'sh1',
            kind: 'section-heading',
            fallbackText: 'heading',
            payload: { title: '제목', level: 2 },
          },
          {
            blockId: 'f1',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            fallbackText: 'fill',
            payload: {
              prompt: '글을 읽고 쓰십시오.',
              materialBlockIds: ['sh1'],
              items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['네'] }] }],
            },
          },
        ],
      },
    ])
    expect(() => ebookChapterDocumentSchema.parse(invalidDoc)).toThrow(/materialBlockIds/)
  })
})

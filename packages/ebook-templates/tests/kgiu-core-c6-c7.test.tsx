import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  checkableBlockItemIds,
  collectPracticeExerciseItems,
  diffExerciseSemantics,
  ebookChapterDocumentSchema,
  exerciseFillItemSegments,
  extractGradableItems,
  extractTranslationKeys,
  gradeExerciseBlock,
  translationKey,
  validateSheetProfileAgainstPage,
  type EbookChapterDocument,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-67', chapterId: 'ch-67', revisionId: 'rev-67' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaDisabled, dataAction, type = 'button', ariaLabel }) => (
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
    showTranslation: true,
    translationLang: 'en',
    translations: {},
    ...overrides,
  }
}

describe('C6 & C7: exercise-fill lines/hints/labels/surface and given worked examples', () => {
  it('validates lines vs segments exclusivity, given rules, and at least one non-given item per block', () => {
    const valid: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '40',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'fill-1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                surface: 'passage',
                items: [
                  {
                    itemId: 'i-ex',
                    lines: [
                      { lineId: 'fl-ex-1', speaker: '가', segments: [{ kind: 'text', text: '어디에 가요?' }] },
                      {
                        lineId: 'fl-ex-2',
                        speaker: '나',
                        segments: [
                          { kind: 'text', text: '학교에 ' },
                          { kind: 'blank', blankId: 'b-ex', acceptedAnswers: ['가요'], given: true },
                          { kind: 'text', text: '.' },
                        ],
                      },
                    ],
                  },
                  {
                    itemId: 'i-1',
                    sourceLabel: '1',
                    lines: [
                      { lineId: 'fl-1-1', speaker: '가', segments: [{ kind: 'text', text: '뭐 해요?' }] },
                      {
                        lineId: 'fl-1-2',
                        speaker: '나',
                        segments: [
                          { kind: 'text', text: '책을 ' },
                          { kind: 'blank', blankId: 'b-1', acceptedAnswers: ['읽어요'], hint: '읽다', label: '(1)' },
                          { kind: 'text', text: '.' },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ch-1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'c-ex',
                    given: true,
                    prompt: '보기 문장',
                    options: [
                      { optionId: 'co-1', label: '① 맞아요' },
                      { optionId: 'co-2', label: '② 틀려요' },
                    ],
                    correctOptionIds: ['co-1'],
                  },
                  {
                    itemId: 'c-1',
                    prompt: '실제 문제',
                    options: [
                      { optionId: 'co-3', label: '① 가' },
                      { optionId: 'co-4', label: '② 나' },
                    ],
                    correctOptionIds: ['co-4'],
                  },
                ],
              },
            },
            {
              blockId: 'm-1',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'ml-ex', label: '보기', given: true },
                  { itemId: 'ml-1', label: '문제' },
                ],
                rightOptions: [
                  { optionId: 'mr-1', label: 'ⓐ 하나' },
                  { optionId: 'mr-2', label: 'ⓑ 둘' },
                ],
                pairs: [
                  { itemId: 'ml-ex', optionId: 'mr-1' },
                  { itemId: 'ml-1', optionId: 'mr-2' },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(valid).success).toBe(true)

    const fillBlock = valid.pages[0]!.blocks[0] as Extract<EbookExerciseBlock, { kind: 'exercise-fill' }>
    expect(exerciseFillItemSegments(fillBlock.payload.items![0]!).length).toBe(4)

    // lineId enters translation keys
    const keys = extractTranslationKeys(valid)
    expect(keys).toEqual(expect.arrayContaining([translationKey.line('fl-ex-1'), translationKey.line('fl-1-2')]))

    // sheet-profile recognizes blankIds inside lines
    const compat = validateSheetProfileAgainstPage(
      {
        templateKey: 'korean-grammar-in-use/beginner',
        revisionId: 'rev-1',
        pageId: 'p1',
        rendererVersion: 1,
        unit: 'pt',
        widthPt: 600,
        heightPt: 800,
        revisionHash: 'abc',
        elements: [{ blockId: 'fill-1', itemId: 'b-1', xPt: 0, yPt: 0, widthPt: 100, heightPt: 20, zIndex: 0 }],
      },
      valid.pages[0]!,
      'rev-1',
    )
    expect(compat.compatible).toBe(true)

    // Both lines and segments on same item -> rejected
    const bothLinesAndSegments = structuredClone(valid)
    ;(bothLinesAndSegments.pages[0]!.blocks[0] as { payload: { items: Array<Record<string, unknown>> } }).payload.items[0]!.segments = [
      { kind: 'blank', blankId: 'b-dup', acceptedAnswers: ['x'] },
    ]
    expect(ebookChapterDocumentSchema.safeParse(bothLinesAndSegments).success).toBe(false)

    // given + open -> rejected
    const givenOpen = structuredClone(valid)
    ;(givenOpen.pages[0]!.blocks[0] as any).payload.items[0].lines[1].segments[1] = {
      kind: 'blank',
      blankId: 'b-ex',
      open: true,
      given: true,
    }
    expect(ebookChapterDocumentSchema.safeParse(givenOpen).success).toBe(false)

    // All items given in fill -> rejected
    const allGivenFill = structuredClone(valid)
    ;(allGivenFill.pages[0]!.blocks[0] as any).payload.items[1].lines[1].segments[1].given = true
    expect(ebookChapterDocumentSchema.safeParse(allGivenFill).success).toBe(false)

    // All items given in choice -> rejected
    const allGivenChoice = structuredClone(valid)
    ;(allGivenChoice.pages[0]!.blocks[1] as any).payload.items[1].given = true
    expect(ebookChapterDocumentSchema.safeParse(allGivenChoice).success).toBe(false)

    // All items given in match -> rejected
    const allGivenMatch = structuredClone(valid)
    ;(allGivenMatch.pages[0]!.blocks[2] as any).payload.leftItems[1].given = true
    expect(ebookChapterDocumentSchema.safeParse(allGivenMatch).success).toBe(false)
  })

  it('excludes given items from grading, extractGradableItems, checkableBlockItemIds, and collectPracticeExerciseItems, while tracking given in diffExerciseSemantics', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '41',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'fill-1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i1',
                    lines: [
                      {
                        lineId: 'l1',
                        segments: [
                          { kind: 'blank', blankId: 'b-given', acceptedAnswers: ['가요'], given: true },
                          { kind: 'blank', blankId: 'b-real', acceptedAnswers: ['먹어요'] },
                          {
                            kind: 'choice',
                            choiceId: 'c-given',
                            given: true,
                            options: [
                              { optionId: 'o1', label: '① 은' },
                              { optionId: 'o2', label: '② 는' },
                            ],
                            correctOptionId: 'o1',
                          },
                          {
                            kind: 'choice',
                            choiceId: 'c-real',
                            options: [
                              { optionId: 'o3', label: '① 이' },
                              { optionId: 'o4', label: '② 가' },
                            ],
                            correctOptionId: 'o4',
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ch-1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'c-ex',
                    given: true,
                    options: [
                      { optionId: 'co1', label: '① 가' },
                      { optionId: 'co2', label: '② 나' },
                    ],
                    correctOptionIds: ['co1'],
                  },
                  {
                    itemId: 'c-q',
                    options: [
                      { optionId: 'co3', label: '① 다' },
                      { optionId: 'co4', label: '② 라' },
                    ],
                    correctOptionIds: ['co4'],
                  },
                ],
              },
            },
            {
              blockId: 'm-1',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'ml-ex', label: '보기', given: true },
                  { itemId: 'ml-q', label: '질문' },
                ],
                rightOptions: [
                  { optionId: 'mr1', label: 'ⓐ 1' },
                  { optionId: 'mr2', label: 'ⓑ 2' },
                ],
                pairs: [
                  { itemId: 'ml-ex', optionId: 'mr1' },
                  { itemId: 'ml-q', optionId: 'mr2' },
                ],
              },
            },
          ],
        },
      ],
    }

    const [fillBlock, choiceBlock, matchBlock] = doc.pages[0]!.blocks as [
      EbookExerciseBlock,
      EbookExerciseBlock,
      EbookExerciseBlock,
    ]

    expect(extractGradableItems(fillBlock).map((x) => x.itemId)).toEqual(['b-real', 'c-real'])
    expect(extractGradableItems(choiceBlock).map((x) => x.itemId)).toEqual(['c-q'])
    expect(extractGradableItems(matchBlock).map((x) => x.itemId)).toEqual(['ml-q'])

    expect(checkableBlockItemIds(fillBlock)).toEqual(['b-real', 'c-real'])
    expect(checkableBlockItemIds(choiceBlock)).toEqual(['c-q'])
    expect(checkableBlockItemIds(matchBlock)).toEqual(['ml-q'])

    expect(collectPracticeExerciseItems(doc).map((x) => `${x.blockId}:${x.itemId}`)).toEqual([
      'fill-1:b-real',
      'fill-1:c-real',
      'ch-1:c-q',
      'm-1:ml-q',
    ])

    const fillGrade = gradeExerciseBlock(fillBlock, {
      'b-real': { kind: 'text', value: '먹어요' },
      'c-real': { kind: 'choice', optionIds: ['o4'] },
    })
    expect(fillGrade.gradableCount).toBe(2)
    expect(fillGrade.correctCount).toBe(2)

    // Toggling given without bumping exerciseVersion triggers diffExerciseSemantics violation
    const toggled = structuredClone(doc)
    ;(toggled.pages[0]!.blocks[1] as any).payload.items[0].given = false
    const violations = diffExerciseSemantics(doc, toggled)
    expect(violations.some((v) => v.blockId === 'ch-1' && v.itemId === 'c-ex' && v.reason === 'answers_changed')).toBe(true)
  })

  it('renders given answers without inputs/buttons, hides item number when segment label is present, shows segment hint, and keeps Check/Reset disabled until real answers exist', () => {
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '42',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'fill-p',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                surface: 'diary',
                items: [
                  {
                    itemId: 'i-given',
                    lines: [
                      {
                        lineId: 'lg-1',
                        speaker: '가',
                        segments: [
                          { kind: 'text', text: '어디에 ' },
                          { kind: 'blank', blankId: 'bg-1', acceptedAnswers: ['가요'], given: true },
                          { kind: 'text', text: '?' },
                        ],
                      },
                    ],
                  },
                  {
                    itemId: 'i-passage',
                    segments: [
                      { kind: 'text', text: '오늘은 ' },
                      { kind: 'blank', blankId: 'bp-1', acceptedAnswers: ['맑아요'], label: '①', hint: '맑다' },
                      { kind: 'text', text: '.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ch-g',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'cg-ex',
                    given: true,
                    prompt: '보기',
                    options: [
                      { optionId: 'cgo1', label: '① 맞아요' },
                      { optionId: 'cgo2', label: '② 틀려요' },
                    ],
                    correctOptionIds: ['cgo1'],
                  },
                  {
                    itemId: 'cg-q',
                    prompt: '문제',
                    options: [
                      { optionId: 'cgo3', label: '① 네' },
                      { optionId: 'cgo4', label: '② 아니요' },
                    ],
                    correctOptionIds: ['cgo3'],
                  },
                ],
              },
            },
            {
              blockId: 'm-g',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'mg-ex', label: '사과', given: true },
                  { itemId: 'mg-q', label: '배' },
                ],
                rightOptions: [
                  { optionId: 'mgo1', label: 'ⓐ apple' },
                  { optionId: 'mgo2', label: 'ⓑ pear' },
                ],
                pairs: [
                  { itemId: 'mg-ex', optionId: 'mgo1' },
                  { itemId: 'mg-q', optionId: 'mgo2' },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ onAnswerChange })} volume={null} mode="reading" />,
    )

    // Fill surface attribute and given blank rendered as non-input span with answer + sr-only label
    const fillEl = container.querySelector('[data-block="fill-p"]')!
    expect(fillEl.querySelector('[data-fill-surface="diary"]')).not.toBeNull()
    expect(fillEl.querySelector('[data-given="true"]')?.textContent).toContain('가요')
    expect(fillEl.querySelector('[data-given="true"]')?.textContent).toContain('Example')
    // Only 1 real blank input exists (bp-1), NOT bg-1
    const blankInputs = fillEl.querySelectorAll('input[data-ebook-blank]')
    expect(blankInputs.length).toBe(1)
    expect(blankInputs[0]?.getAttribute('aria-label')).toContain('①')
    expect(fillEl.querySelector('[data-segment-label]')?.textContent).toBe('①')
    expect(fillEl.querySelector('[data-segment-hint]')?.textContent).toContain('맑다')
    // Check button disabled and no Reset button when unanswered
    const checkBtn = fillEl.querySelector('[data-exercise-footer] button') as HTMLButtonElement | null
    expect((checkBtn as HTMLButtonElement | null)?.disabled).toBe(true)
    expect(fillEl.textContent).not.toContain('Reset')

    // Choice given item renders non-button spans, only real item has clickable buttons
    const choiceEl = container.querySelector('[data-block="ch-g"]')!
    expect(choiceEl.querySelector('[data-given="true"] [data-given-selected="true"]')?.textContent).toContain('① 맞아요')
    const choiceButtons = choiceEl.querySelectorAll('button[aria-pressed]')
    expect(choiceButtons.length).toBe(2)

    // Match given row renders non-button spans, only real row has clickable buttons
    const matchEl = container.querySelector('[data-block="m-g"]')!
    expect(matchEl.querySelector('[data-match-row][data-given="true"] [data-given-selected="true"]')?.textContent).toContain('ⓐ apple')
    const matchButtons = matchEl.querySelectorAll('button[aria-pressed]')
    expect(matchButtons.length).toBe(2)

    // Clicking real match option works
    fireEvent.click(matchButtons[1]!)
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'm-g', itemId: 'mg-q', exerciseVersion: 1 },
      { kind: 'match', optionId: 'mgo2' },
    )
  })
})

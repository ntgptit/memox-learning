// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookAnswerState, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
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
    sessionContext: { ebookId: 'kgiu-ui4', chapterId: 'u-ui4', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    controls,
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

describe('UI-4 blockers (UO-1..UO-4, UO-8, UO-33, K2..K5, Q3, Q4)', () => {
  it('UO-1 & UO-8: wraps long given blanks without nowrap and renders segment hint on given', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '40',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-given',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i-long-given',
                    segments: [
                      { kind: 'text', text: '예시: ' },
                      {
                        kind: 'blank',
                        blankId: 'bl-long',
                        acceptedAnswers: ['오늘은 날씨가 아주 맑아서 친구와 공원에 가기로 했어요'],
                        given: true,
                      },
                      { kind: 'text', text: '.' },
                    ],
                  },
                  {
                    itemId: 'i-hint-given',
                    segments: [
                      { kind: 'text', text: '보기: ' },
                      {
                        kind: 'blank',
                        blankId: 'bl-hint',
                        acceptedAnswers: ['먹어야겠어요'],
                        hint: '-아/어야겠어요',
                        given: true,
                      },
                    ],
                  },
                  {
                    itemId: 'i-real',
                    segments: [{ kind: 'blank', blankId: 'bl-real', acceptedAnswers: ['가요'], size: 's' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={vol} mode="crafted" />)
    const longGiven = container.querySelector('[data-given="true"]')!
    expect(longGiven.className).not.toContain('whitespace-nowrap')
    expect(longGiven.querySelector('.eb-f-given')).not.toBeNull()
    expect(container.querySelector('[data-segment-hint]')?.textContent).toContain('-아/어야겠어요')
  })

  it('UO-2, K2, K3, K4, N-2: renders inline-flow fill with glued tails, size presets (s/m/l/line textarea), speech-bubble-arrow vs speech-bubble, and picture-left groups', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p2',
          pageOrder: 1,
          pageLabel: '36',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-flow',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'speech-bubble-arrow',
              payload: {
                mediaSize: 'large',
                items: [
                  {
                    itemId: 'i-hdr',
                    isContext: true,
                    lines: [
                      { lineId: 'lh-1', segments: [{ kind: 'text', text: '지난주' }] },
                      { lineId: 'lh-2', segments: [{ kind: 'text', text: '오늘' }] },
                    ],
                  },
                  {
                    itemId: 'i-bubble',
                    assetId: 'img-bubble-1',
                    alt: 'Synthetic bubble scene',
                    lines: [
                      {
                        lineId: 'lb-1',
                        speaker: '가',
                        segments: [
                          { kind: 'text', text: '친구가 ' },
                          { kind: 'blank', blankId: 'b-s', acceptedAnswers: ['가자'], size: 's' },
                          { kind: 'text', text: '고 했어요.' },
                        ],
                      },
                      {
                        lineId: 'lb-2',
                        speaker: '나',
                        segments: [
                          { kind: 'blank', blankId: 'b-line', acceptedAnswers: ['긴 문장을 직접 써 보세요'], size: 'line' },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-no-arrow',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'speech-bubble',
              payload: {
                mediaSize: 'large',
                items: [
                  {
                    itemId: 'i-bubble-2',
                    assetId: 'img-bubble-2',
                    alt: 'Synthetic bubble scene 2',
                    segments: [{ kind: 'blank', blankId: 'b-m', acceptedAnswers: ['좋아요'] }],
                  },
                ],
              },
            },
            {
              blockId: 'b-pic-left',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'picture-left',
              payload: {
                groups: [
                  {
                    groupId: 'g1',
                    assetId: 'img-g1',
                    alt: 'Group 1 synthetic',
                    items: [{ itemId: 'ig-1', segments: [{ kind: 'blank', blankId: 'bg-1', acceptedAnswers: ['하나'], size: 'l' }] }],
                  },
                  {
                    groupId: 'g2',
                    assetId: 'img-g2',
                    alt: 'Group 2 synthetic',
                    items: [{ itemId: 'ig-2', segments: [{ kind: 'blank', blankId: 'bg-2', acceptedAnswers: ['둘'], size: 'm' }] }],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={vol} mode="crafted" />)
    const flowBlock = container.querySelector('[data-block="b-flow"]')!
    expect(flowBlock.querySelector('[data-speech-bubble-header="true"]')).not.toBeNull()
    expect(flowBlock.querySelector('.kgiu-speech-arrow')).not.toBeNull()
    expect(flowBlock.querySelector('.eb-f-glue')?.textContent).toBe('고')
    expect(flowBlock.querySelector('input[data-blank-size="s"]')).not.toBeNull()
    expect(flowBlock.querySelector('textarea[data-blank-size="line"]')).not.toBeNull()

    const noArrowBlock = container.querySelector('[data-block="b-no-arrow"]')!
    expect(noArrowBlock.querySelector('[data-speech-bubble-box]')).not.toBeNull()
    expect(noArrowBlock.querySelector('.kgiu-speech-arrow')).toBeNull()

    const picLeft = container.querySelector('[data-block="b-pic-left"]')!
    expect(picLeft.querySelectorAll('[data-picture-left="true"]').length).toBe(2)
  })

  it('UO-3, N-1, N-3, UO-40, US-32: unlocks wrong answers for retry, reveals reference answers on Show answers, announces via role=status, uses aria-disabled and data-action', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p3',
          pageOrder: 1,
          pageLabel: '180',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'b-q3',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q-1',
                    segments: [
                      { kind: 'blank', blankId: 'b-ok', acceptedAnswers: ['맞음'] },
                      { kind: 'text', text: ' ' },
                      { kind: 'blank', blankId: 'b-bad', acceptedAnswers: ['정답'] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-q3-ch',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'c-1',
                    prompt: '고르세요.',
                    options: [
                      { optionId: 'o1', label: '① 첫째' },
                      { optionId: 'o2', label: '② 둘째' },
                    ],
                    correctOptionIds: ['o2'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const answers: Record<string, EbookAnswerState> = {
      'b-q3:b-ok': { value: { kind: 'text', value: '맞음' }, exerciseVersion: 1, checked: true },
      'b-q3:b-bad': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
      'b-q3-ch:c-1': { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1, checked: true },
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost({ answers })} volume={vol} mode="crafted" />)

    const fillBlock = container.querySelector('[data-block="b-q3"]')!
    const inputs = fillBlock.querySelectorAll('input[data-ebook-blank]') as NodeListOf<HTMLInputElement>
    // Correct blank locked, incorrect blank stays editable for retry
    expect(inputs[0]!.disabled).toBe(true)
    expect(inputs[1]!.disabled).toBe(false)
    // Multi-blank single item scored as 0/1 question (N-1)
    expect(fillBlock.textContent).toContain('"correct":0,"total":1')
    // Footer has data-action and aria-disabled on Check, plus role="status"
    const checkBtn = fillBlock.querySelector('[data-action="check"] button')!
    expect(checkBtn.getAttribute('aria-disabled')).toBe('true')
    expect(fillBlock.querySelector('[role="status"]')?.textContent).toContain('ebook.exercise.statusSummary')

    // Click Show answers -> reveals referenceAnswer and locks wrong blank
    const showAnsBtn = fillBlock.querySelector('[data-action="reveal-answers"] button')!
    fireEvent.click(showAnsBtn)
    expect(fillBlock.querySelector('[data-revealed-answer="b-bad"]')?.textContent).toContain('정답')
    expect((fillBlock.querySelectorAll('input[data-ebook-blank]')[1] as HTMLInputElement).disabled).toBe(true)
    expect(fillBlock.querySelector('[role="status"]')?.textContent).toContain('ebook.exercise.answersRevealed')

    // Choice block Show answers marks correct option with symbol + text
    const choiceBlock = container.querySelector('[data-block="b-q3-ch"]')!
    const choiceReveal = choiceBlock.querySelector('[data-action="reveal-answers"] button')!
    fireEvent.click(choiceReveal)
    expect(choiceBlock.querySelector('[data-choice-option="o2"] [data-revealed-correct]')).not.toBeNull()
  })

  it('UO-33 & K5 & UO-31: renders th scope=row/rowgroup across real columns after rowSpan when headerColumns=2 and puts region/tabIndex on scroll box', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p4',
          pageOrder: 1,
          pageLabel: '31',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-tbl',
              kind: 'cue-table',
              payload: {
                headers: ['품사', '시제', '형태'],
                headerColumns: 2,
                rows: [
                  {
                    lineId: 'rt-1',
                    cells: [
                      { text: '동사', rowSpan: 2 },
                      '과거',
                      '-았/었던',
                    ],
                  },
                  {
                    lineId: 'rt-2',
                    cells: ['현재', '-는'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={vol} mode="crafted" />)
    const scrollBox = container.querySelector('.eb-cue-table-scroll')!
    expect(scrollBox.getAttribute('role')).toBe('region')
    expect(scrollBox.getAttribute('tabindex')).toBe('0')

    const bodyRows = container.querySelectorAll('tbody tr')
    const row0Ths = Array.from(bodyRows[0]!.querySelectorAll('th'))
    expect(row0Ths.map((el) => [el.textContent, el.getAttribute('scope')])).toEqual([
      ['동사', 'rowgroup'],
      ['과거', 'row'],
    ])
    const row1Ths = Array.from(bodyRows[1]!.querySelectorAll('th'))
    expect(row1Ths.map((el) => [el.textContent, el.getAttribute('scope')])).toEqual([['현재', 'row']])
  })
})

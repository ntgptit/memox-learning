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

  it('UO-42: renders two-column keyboard-accessible KGIU match exercise with given pair, role=status announcements, and Show answers reveal', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-match',
          pageOrder: 1,
          pageLabel: '295',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-match',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                prompt: '알맞은 것끼리 연결하세요.',
                leftItems: [
                  { itemId: 'ml-g', label: '보기 항목', given: true },
                  { itemId: 'ml-1', label: '첫 번째' },
                ],
                rightOptions: [
                  { optionId: 'mo-a', label: '보기 짝' },
                  { optionId: 'mo-b', label: '정답 짝' },
                ],
                pairs: [
                  { itemId: 'ml-g', optionId: 'mo-a' },
                  { itemId: 'ml-1', optionId: 'mo-b' },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container, rerender } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ onAnswerChange })} volume={vol} mode="crafted" />,
    )
    expect(container.querySelector('[data-kgiu-match="two-column"]')).not.toBeNull()
    expect(container.querySelector('[data-match-left="ml-g"]')?.textContent).toContain('ⓐ')

    const leftBtn = container.querySelector('[data-match-left="ml-1"] button') as HTMLButtonElement
    const wrongRightBtn = container.querySelector('[data-match-right="mo-a"] button') as HTMLButtonElement
    fireEvent.click(leftBtn)
    expect(leftBtn.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(wrongRightBtn)
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'b-match', itemId: 'ml-1', exerciseVersion: 1 },
      { kind: 'match', optionId: 'mo-a' },
    )
    expect(container.querySelector('[data-kgiu-match] [role="status"]')?.textContent).toContain('ebook.match.pairedAnnouncement')

    // Re-render with checked wrong answer and trigger Show answers
    rerender(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          answers: {
            'b-match:ml-1': { value: { kind: 'match', optionId: 'mo-a' }, exerciseVersion: 1, checked: true },
          },
        })}
        volume={vol}
        mode="crafted"
      />,
    )
    const revealBtn = container.querySelector('[data-action="reveal-answers"] button') as HTMLButtonElement
    fireEvent.click(revealBtn)
    expect(container.querySelector('[data-revealed-answer="ml-1"]')?.textContent).toContain('ⓑ')
    expect(container.querySelector('[data-revealed-answer="ml-1"]')?.textContent).toContain('정답 짝')
  })

  it('UO-35, UO-37, UO-38, UO-41, K6, K9, K10, K11, US-16, US-35, UO-17, UO-28/US-37: verifies shared 75-chapter contracts', async () => {
    const intVol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')

    const intDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p-opener',
          pageOrder: 1,
          pageLabel: '169',
          side: 'right',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'h-open',
              kind: 'section-heading',
              payload: { level: 1, badge: '10장', title: '피동 표현' },
            },
          ],
        },
        {
          pageId: 'p-lesson',
          pageOrder: 2,
          pageLabel: '173',
          side: 'right',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h-les',
              kind: 'section-heading',
              payload: {
                level: 2,
                badge: '01',
                title: 'V-이/히/리/기',
                audioCue: { cueId: 'ac-1', trackKey: 'track-012', label: 'Track 12' },
              },
            },
            {
              blockId: 'h-sec',
              kind: 'section-heading',
              appearance: 'label-grammar',
              payload: { level: 3, title: '문법을 알아볼까요?' },
            },
            {
              blockId: 'note-gram',
              kind: 'page-note',
              payload: { tone: 'info', body: '동사에 –(느)ㄴ다고 붙입니다.' },
            },
            {
              blockId: 'tbl-label-col',
              kind: 'cue-table',
              appearance: 'label-column',
              payload: {
                headers: ['Sentence', 'Label'],
                headerHidden: true,
                rows: [
                  { lineId: 'lc-1', cells: [{ text: '문이 열렸어요.', cellId: 'c1' }, { text: '— 피동사', cellId: 'c2' }] },
                ],
              },
            },
            {
              blockId: 'tbl-irreg',
              kind: 'cue-table',
              appearance: 'irregular-table',
              payload: {
                headers: ['Base', 'Form'],
                rows: [
                  {
                    lineId: 'ir-1',
                    cells: [
                      { text: '1', tone: 'head' },
                      { text: '걸어요', tone: 'changed' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'gal-seq',
              kind: 'illustration-gallery',
              appearance: 'sequence-4',
              payload: {
                items: [
                  { itemId: 'sq-1', assetId: 'sq-1', alt: 'Step 1', caption: '1' },
                  { itemId: 'sq-2', assetId: 'sq-2', alt: 'Step 2', caption: '2' },
                ],
              },
            },
            {
              blockId: 'drill-1',
              kind: 'speaking-drill',
              payload: {
                modelLines: [{ lineId: 'dm-1', speaker: '가', text: '==a:창문==이 ==b:열렸어요==.' }],
                cuePairs: [
                  {
                    itemId: 'dcp-1',
                    chips: ['창문', '열리다'],
                    sampleLines: [{ speaker: '가', text: '==a:창문==이 ==b:열렸어요==.' }],
                  },
                ],
              },
            },
            {
              blockId: 'tip-1',
              kind: 'glossary-box',
              payload: { title: 'Tip', entries: [{ vocabId: 'tv-1', term: '표현' }] },
            },
          ],
        },
        {
          pageId: 'p-test-even',
          pageOrder: 3,
          pageLabel: '180',
          side: 'left',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'ex-no-tr',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '쓰세요.',
                items: [{ itemId: 'nt-1', segments: [{ kind: 'blank', blankId: 'nt-b1', acceptedAnswers: ['답'] }] }],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={intDoc}
        host={makeHost({
          uiLang: 'vi',
          translationLang: 'en',
          translations: {
            'note:note-gram': 'Attached to a verb.',
            'line:dm-1': 'The window opened.',
            'vocab:tv-1': 'expression',
          },
        })}
        volume={intVol}
        mode="crafted"
      />,
    )

    // UO-28 / US-37: no footer on opener; chapter title formatted "10. 피동 표현" without "장"; even chapter-test omits book title
    expect(container.querySelector('[data-page-id="p-opener"] .kgiu-running-footer')).toBeNull()
    expect(container.querySelector('[data-page-id="p-lesson"] .kgiu-running-footer')?.textContent).toContain('10. 피동 표현')
    expect(container.querySelector('[data-page-id="p-test-even"] .kgiu-running-footer .kgiu-footer-in-use')).toBeNull()

    // UO-37: brush banner uses h3, Tip uses h4
    expect(container.querySelector('h3[data-kgiu-brush]')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-tip-bubble] h4')).not.toBeNull()

    // UO-35: grammar form wrapped in nowrap span
    expect(container.querySelector('[data-kgiu-note] [data-grammar-form="true"]')?.textContent).toBe('–(느)ㄴ다고')

    // UO-38: translation carries lang="en", footer buttons carry lang="vi"
    expect(container.querySelector('[data-kgiu-note] [lang="en"]')?.textContent).toContain('Attached to a verb.')
    expect(container.querySelector('[data-exercise-footer][lang="vi"]')).not.toBeNull()

    // UO-48 / US-34: audio disc has space between Track and number and headphone icon
    const discBtn = container.querySelector('.kgiu-disc-btn')!
    expect(discBtn.textContent).toContain('Track 12')
    expect(discBtn.getAttribute('data-audio-style')).toBe('headphone')
    expect(discBtn.querySelector('svg')).not.toBeNull()

    // K6 / K11 / K9: label-column, irregular-table head/changed tones, sequence-4 gallery
    expect(container.querySelector('[data-kgiu-table="label-column"]')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-table="irregular-table"] [data-cell-tone="head"]')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-table="irregular-table"] [data-cell-tone="changed"]')).not.toBeNull()
    expect(container.querySelector('[data-appearance="sequence-4"]')).not.toBeNull()

    // UO-17: clicking row matching model keeps model dialogue + translation
    const drillRow = container.querySelector('.kgiu-drill-row') as HTMLButtonElement
    fireEvent.click(drillRow)
    expect(container.querySelector('.kgiu-drill-model')?.textContent).toContain('The window opened.')

    // US-35: exercise with no translations hides toggle button
    expect(container.querySelector('[data-kgiu-tr-toggle="ex-no-tr"]')).toBeNull()

    // K10 + US-16 on Advanced: continued frame hides ONLY first block prompt; reading-passage shares exercise translation toggle
    const advDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'pa-cont',
          pageOrder: 1,
          pageLabel: '37',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-c1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-cont', kind: 'exercise', continued: true },
              payload: {
                continuedPrompt: true,
                prompt: '이전 페이지 이어지는 문제',
                items: [{ itemId: 'ic-1', segments: [{ kind: 'blank', blankId: 'bc-1', acceptedAnswers: ['일'] }] }],
              },
            },
            {
              blockId: 'ex-c2',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-cont', kind: 'exercise', continued: true },
              payload: {
                prompt: '2. 같은 프레임의 새 문제',
                items: [{ itemId: 'ic-2', segments: [{ kind: 'blank', blankId: 'bc-2', acceptedAnswers: ['이'] }] }],
              },
            },
          ],
        },
        {
          pageId: 'pa-40',
          pageOrder: 2,
          pageLabel: '40',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'rp-40',
              kind: 'reading-passage',
              frame: { frameId: 'f-40', kind: 'exercise' },
              payload: { paragraphs: [{ lineId: 'rp-l1', text: '읽기 본문입니다.' }] },
            },
            {
              blockId: 'ex-40',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-40', kind: 'exercise' },
              payload: {
                prompt: '답을 쓰세요.',
                items: [{ itemId: 'i40-1', segments: [{ kind: 'blank', blankId: 'b40-1', acceptedAnswers: ['네'] }] }],
              },
            },
            {
              blockId: 'tail-note',
              kind: 'page-note',
              frame: { frameId: 'f-40', kind: 'exercise' },
              payload: { tone: 'info', body: '다음 글을 읽고 답하세요.' },
            },
            {
              blockId: 'tail-read',
              kind: 'reading-passage',
              frame: { frameId: 'f-40', kind: 'exercise' },
              payload: { paragraphs: [{ lineId: 'tr-l1', text: '기사 본문입니다.' }] },
            },
          ],
        },
      ],
    }

    const { container: advC } = render(
      <EbookChapterRenderer
        document={advDoc}
        host={makeHost({
          translations: {
            'line:rp-l1': 'This is the reading passage.',
            'prompt:ex-40': 'Write your answer.',
            'note:tail-note': 'Read the following article.',
            'line:tr-l1': 'This is the article body.',
          },
        })}
        volume={advVol}
        mode="crafted"
      />,
    )
    // K10: first continued block prompt is sr-only, second continued block prompt is visible (K23 splits "2. ")
    expect(advC.querySelector('[data-block="ex-c1"] [data-continued-prompt="hidden"]')).not.toBeNull()
    expect(advC.querySelector('[data-block="ex-c2"] [data-continued-prompt="hidden"]')).toBeNull()
    expect(advC.querySelector('[data-block="ex-c2"] [data-prompt-num="2"]')?.textContent).toBe('2')
    expect(advC.querySelector('[data-block="ex-c2"] .kgiu-ex-prompt')?.textContent).toBe('같은 프레임의 새 문제')

    // US-16: reading-passage translation hidden by default, revealed when exercise toggle clicked
    expect(advC.querySelector('[data-block="rp-40"]')?.textContent).not.toContain('This is the reading passage.')
    const ex40Toggle = advC.querySelector('[data-kgiu-tr-toggle="ex-40"]') as HTMLButtonElement
    expect(ex40Toggle).not.toBeNull()
    fireEvent.click(ex40Toggle)
    expect(advC.querySelector('[data-block="rp-40"]')?.textContent).toContain('This is the reading passage.')
    expect(advC.querySelector('[data-block="ex-40"]')?.textContent).toContain('Write your answer.')

    // US-16 trailing exercise lead (Adv p40 note1 + read1): hidden by default, revealed together by own toggle
    expect(advC.querySelector('[data-block="tail-note"]')?.textContent).not.toContain('Read the following article.')
    expect(advC.querySelector('[data-block="tail-read"]')?.textContent).not.toContain('This is the article body.')
    const tailToggle = advC.querySelector('[data-kgiu-tr-toggle="tail-note"]') as HTMLButtonElement
    expect(tailToggle).not.toBeNull()
    fireEvent.click(tailToggle)
    expect(advC.querySelector('[data-block="tail-note"]')?.textContent).toContain('Read the following article.')
    expect(advC.querySelector('[data-block="tail-read"]')?.textContent).toContain('This is the article body.')

    // UO-28 Beginner even page omits book title; N-4 Beginner hides item translations by default
    const begDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'pb-even',
          pageOrder: 1,
          pageLabel: '284',
          side: 'left',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'beg-ex',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: 'Complete the sentence.',
                items: [{ itemId: 'bi-1', segments: [{ kind: 'blank', blankId: 'bb-1', acceptedAnswers: ['네'] }] }],
              },
            },
          ],
        },
      ],
    }
    const { container: begC } = render(
      <EbookChapterRenderer
        document={begDoc}
        host={makeHost({ translations: { 'item:bi-1': 'Self-translated sentence.' } })}
        volume={begVol}
        mode="crafted"
      />,
    )
    expect(begC.querySelector('.kgiu-running-footer .kgiu-footer-in-use')).toBeNull()
    expect(begC.textContent).not.toContain('Self-translated sentence.')
    expect(begC.querySelector('[data-kgiu-tr-toggle="beg-ex"]')).not.toBeNull()
  })

  it('UI-5 A1 & A2: announces wrong items by stripped sourceLabel deduplicated per question, counts revealed questions, and styles inline fill-choice wrong/correct', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-a12',
          pageOrder: 1,
          pageLabel: '294',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-a1',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q-given',
                    sourceLabel: '(1)',
                    segments: [{ kind: 'blank', blankId: 'bg-1', acceptedAnswers: ['예시'], given: true }],
                  },
                  {
                    itemId: 'q-multi',
                    sourceLabel: '(6)',
                    segments: [
                      { kind: 'blank', blankId: 'bm-1', acceptedAnswers: ['하나'] },
                      { kind: 'text', text: ' ' },
                      { kind: 'blank', blankId: 'bm-2', acceptedAnswers: ['둘'] },
                    ],
                  },
                  {
                    itemId: 'q-choice',
                    sourceLabel: '(7)',
                    segments: [
                      {
                        kind: 'choice',
                        choiceId: 'ch-7',
                        options: [
                          { optionId: 'opt-a', label: '맞음' },
                          { optionId: 'opt-b', label: '틀림' },
                        ],
                        correctOptionId: 'opt-a',
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const answers: Record<string, EbookAnswerState> = {
      'b-a1:bm-1': { value: { kind: 'text', value: '오답1' }, exerciseVersion: 1, checked: true },
      'b-a1:bm-2': { value: { kind: 'text', value: '오답2' }, exerciseVersion: 1, checked: true },
      'b-a1:ch-7': { value: { kind: 'choice', optionIds: ['opt-b'] }, exerciseVersion: 1, checked: true },
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ answers })} volume={vol} mode="crafted" />,
    )

    // A1: wrong labels must be "6, 7" (deduplicated per question, skipping given (1), preserving non-1-based sourceLabel!)
    const statusText = container.querySelector('[role="status"]')?.textContent ?? ''
    expect(statusText).toContain('"items":"6, 7"')
    expect(statusText).not.toContain('1, 2, 3')

    // A2: selected wrong inline choice carries data-choice-wrong="true" + sr-only label
    const wrongOpt = container.querySelector('[data-fill-choice="ch-7"] [data-choice-wrong="true"]')
    expect(wrongOpt).not.toBeNull()
    expect(wrongOpt?.textContent).toContain('ebook.grade.incorrect')

    // Click Show answers: revealed count = 2 QUESTIONS (not 3 segments!), correct inline choice carries data-choice-correct-revealed="true" + ✓ + sr-only
    const revealBtn = container.querySelector('[data-action="reveal-answers"] button') as HTMLButtonElement
    fireEvent.click(revealBtn)
    expect(container.querySelector('[role="status"]')?.textContent).toContain('"count":2')
    const revealedOpt = container.querySelector('[data-fill-choice="ch-7"] [data-choice-correct-revealed="true"]')
    expect(revealedOpt).not.toBeNull()
    expect(revealedOpt?.textContent).toContain('✓')
    expect(revealedOpt?.textContent).toContain('ebook.exercise.correctOptionMark')
  })

  it('UI-5 K12, K13, B7, B2: renders picture-right layout, word-forms continuation indent, aligned compare table with note join, and note example+Tip pairing', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const intVol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')

    // K12: exercise-fill appearance="picture-right" splits illustration to right column and keeps bogi/sentences on left
    const k12Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k12',
          pageOrder: 1,
          pageLabel: '286',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'mat-bogi',
              kind: 'page-note',
              appearance: 'bogi',
              payload: { title: '보기', tone: 'info', body: '가다 / 오다' },
            },
            {
              blockId: 'mat-pic',
              kind: 'illustration',
              payload: { assetId: 'pic-k12', alt: 'Synthetic picture right' },
            },
            {
              blockId: 'ex-k12',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'picture-right',
              payload: {
                prompt: 'Complete using the picture.',
                materialBlockIds: ['mat-bogi', 'mat-pic'],
                items: [{ itemId: 'ik-1', segments: [{ kind: 'blank', blankId: 'bk-1', acceptedAnswers: ['가요'] }] }],
              },
            },
          ],
        },
      ],
    }
    const { container: begC } = render(<EbookChapterRenderer document={k12Doc} host={makeHost()} volume={begVol} mode="crafted" />)
    expect(begC.querySelector('[data-picture-right="true"]')).not.toBeNull()
    expect(begC.querySelector('.kgiu-pic-right-media')?.textContent).toContain('Synthetic picture right')
    expect(begC.querySelectorAll('[data-block="mat-pic"]').length).toBe(1)

    // K13 + B7: word-forms prefix indent + aligned compare table joined directly after note frame
    const k13Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p-k13',
          pageOrder: 1,
          pageLabel: '177',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'n-top',
              kind: 'page-note',
              frame: { frameId: 'f-note', kind: 'note', label: '알아두세요!' },
              payload: { tone: 'info', body: '참고 설명입니다.' },
            },
            {
              blockId: 'cmp-l1',
              kind: 'page-note',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 1, label: 'A형' },
              payload: { tone: 'info', body: '(1) 왼쪽 첫 항목' },
            },
            {
              blockId: 'cmp-l2',
              kind: 'example-box',
              appearance: 'word-forms',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 1 },
              payload: {
                lines: [
                  { lineId: 'wf-1', text: '가다 – 갔어요' },
                  { lineId: 'wf-2', text: '갈 거예요' },
                ],
              },
            },
            {
              blockId: 'cmp-r1',
              kind: 'page-note',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 2, label: 'B형' },
              payload: { tone: 'info', body: '(1) 오른쪽 첫 항목' },
            },
            {
              blockId: 'cmp-r2',
              kind: 'page-note',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 2 },
              payload: { tone: 'info', body: '(2) 오른쪽 둘째 항목' },
            },
          ],
        },
      ],
    }
    const { container: intC } = render(<EbookChapterRenderer document={k13Doc} host={makeHost()} volume={intVol} mode="crafted" />)
    expect(intC.querySelector('[data-kgiu-joined-compare="prev-note"]')).not.toBeNull()
    expect(intC.querySelector('.kgiu-compare-table')).not.toBeNull()
    const wfIndent = intC.querySelector('[data-kgiu-example="word-forms"] [data-wf-indent]')
    expect(wfIndent).not.toBeNull()
    expect(wfIndent?.textContent).toBe('가다 – ')

    // B2: Advanced note frame pairs example-box + Tip side-by-side
    const b2Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-b2',
          pageOrder: 1,
          pageLabel: '35',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-tip-pair',
              kind: 'example-box',
              frame: { frameId: 'f-adv-note', kind: 'note', label: '더 알아볼까요?' },
              payload: { lines: [{ lineId: 'et-1', text: '예문입니다.' }] },
            },
            {
              blockId: 'tip-pair',
              kind: 'glossary-box',
              frame: { frameId: 'f-adv-note', kind: 'note' },
              payload: { title: 'Tip', entries: [{ vocabId: 'vp-1', term: '단어' }] },
            },
          ],
        },
      ],
    }
    const { container: advC } = render(
      <EbookChapterRenderer
        document={b2Doc}
        host={makeHost({ translations: { 'vocab:vp-1': 'word' } })}
        volume={advVol}
        mode="crafted"
      />,
    )
    expect(advC.querySelector('[data-note-example-with-tip]')).not.toBeNull()

    // K14 & K15: plain ==x== in example-box + 보기 given-with-hint item rendered as bogi box and skipped in grading
    const k1415Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k1415',
          pageOrder: 1,
          pageLabel: '328',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-k14',
              kind: 'example-box',
              payload: { lines: [{ lineId: 'k14-1', text: '이 단어는 ==강조==입니다.' }] },
            },
            {
              blockId: 'fill-k15',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i-bogi',
                    sourceLabel: '보기',
                    segments: [
                      { kind: 'text', text: '날씨가 ' },
                      { kind: 'blank', blankId: 'bk-bogi', acceptedAnswers: ['더워요'], hint: '덥다', given: true },
                      { kind: 'text', text: '.' },
                    ],
                  },
                  {
                    itemId: 'i-q1',
                    sourceLabel: '(1)',
                    segments: [{ kind: 'blank', blankId: 'bk-q1', acceptedAnswers: ['추워요'], hint: '춥다' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const { container: k1415C } = render(
      <EbookChapterRenderer
        document={k1415Doc}
        host={makeHost({
          answers: { 'fill-k15:bk-q1': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true } },
        })}
        volume={begVol}
        mode="crafted"
      />,
    )
    const plainMark = k1415C.querySelector('[data-block="ex-k14"] .eb-ev-mark')
    expect(plainMark).not.toBeNull()
    expect(plainMark?.textContent).toBe('강조')
    expect(k1415C.querySelector('[data-bogi-item="true"] .kgiu-bogi-pill')?.textContent).toBe('보기')
    expect(k1415C.querySelector('[data-bogi-item="true"] [data-segment-hint]')?.textContent).toContain('덥다')
    expect(k1415C.querySelector('[data-block="fill-k15"] [role="status"]')?.textContent).toContain('"total":1')

    // K16: passage-box three variants (segments prose indent, dialogue with speaker, lines with 〈heading〉 and • bullets)
    const k16Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-k16',
          pageOrder: 1,
          pageLabel: '239',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'pb-prose',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                wordBank: ['맞닿았다'],
                items: [
                  {
                    itemId: 'pb-p1',
                    segments: [
                      { kind: 'text', text: '지난 주말에 여행을 갔다. ' },
                      { kind: 'blank', blankId: 'pb-b1', acceptedAnswers: ['아름다웠다'] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'pb-dlg',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                items: [
                  {
                    itemId: 'pb-d1',
                    lines: [
                      { lineId: 'pd-1', speaker: '가', segments: [{ kind: 'text', text: '뉴스 봤어요?' }] },
                      { lineId: 'pd-2', speaker: '나', segments: [{ kind: 'blank', blankId: 'pb-b2', acceptedAnswers: ['네'] }] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'pb-bul',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                items: [
                  {
                    itemId: 'pb-u1',
                    lines: [
                      { lineId: 'pu-1', segments: [{ kind: 'text', text: '〈등산 시 유의점〉' }] },
                      {
                        lineId: 'pu-2',
                        segments: [
                          { kind: 'text', text: '• 무리하면 다치기 ' },
                          { kind: 'blank', blankId: 'pb-b3', acceptedAnswers: ['십상이다'] },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const { container: k16C } = render(<EbookChapterRenderer document={k16Doc} host={makeHost()} volume={advVol} mode="crafted" />)
    expect(k16C.querySelector('[data-block="pb-prose"] [data-passage-box="true"] [data-passage-prose="true"]')).not.toBeNull()
    // WordBank must stay OUTSIDE passage-box
    expect(k16C.querySelector('[data-block="pb-prose"] [data-passage-box="true"] .kgiu-word-bank')).toBeNull()
    expect(k16C.querySelector('[data-block="pb-prose"] .kgiu-word-bank')).not.toBeNull()
    // Dialogue inside passage-box has speakers and NO prose indent
    expect(k16C.querySelector('[data-block="pb-dlg"] [data-passage-box="true"] .eb-f-who')?.textContent).toBe('가')
    expect(k16C.querySelector('[data-block="pb-dlg"] [data-passage-prose="true"]')).toBeNull()
    // Heading & bullet lines inside passage-box
    expect(k16C.querySelector('[data-block="pb-bul"] [data-passage-heading="true"]')?.textContent).toBe('〈등산 시 유의점〉')
    expect(k16C.querySelector('[data-block="pb-bul"] [data-passage-bullet="true"]')).not.toBeNull()
  })

  it('UI-6 Core contracts: K2b xs blank, A2 inline multi-blank passage, A3 newline split segments, K17 columns-2/3, K22 bare vs parenthesized blank', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-ui6-core',
          pageOrder: 1,
          pageLabel: '254',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-a2',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                items: [
                  {
                    itemId: 'a2-i1',
                    segments: [
                      { kind: 'text', text: '앞 문장 ' },
                      { kind: 'blank', blankId: 'a2-b1', acceptedAnswers: ['일'], size: 'line' },
                      { kind: 'text', text: ' 중간 문장 ' },
                      { kind: 'blank', blankId: 'a2-b2', acceptedAnswers: ['이'], size: 'xs' },
                      { kind: 'text', text: ' 끝.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ex-a3',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'a3-i1',
                    segments: [
                      { kind: 'blank', blankId: 'a3-b1', acceptedAnswers: ['첫째 줄'], size: 'line' },
                      { kind: 'text', text: '\n윤 변호사는 ' },
                      { kind: 'blank', blankId: 'a3-b2', acceptedAnswers: ['둘째 줄'], size: 'line' },
                      { kind: 'text', text: '.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ex-k22',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'k22-1',
                    prompt: '괄호 ({{blank}}) 와 밑줄 {{blank}}.',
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

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={advVol} mode="crafted" />)
    // A2: passage-box with size="line" must NOT set data-fill="line" flex mode, renders inline input
    const a2P = container.querySelector('[data-block="ex-a2"] .eb-f-text')!
    expect(a2P.getAttribute('data-fill')).toBeNull()
    expect(a2P.querySelector('input[data-blank-size="line"]')).not.toBeNull()
    // K2b: xs blank input rendered
    expect(a2P.querySelector('input[data-blank-size="xs"]')).not.toBeNull()
    // A3: newline splits segments into 2 separate .eb-f-text lines, each with data-fill="line"
    const a3Lines = container.querySelectorAll('[data-block="ex-a3"] .eb-f-text')
    expect(a3Lines.length).toBe(2)
    expect(a3Lines[0]!.getAttribute('data-fill')).toBe('line')
    expect(a3Lines[1]!.getAttribute('data-fill')).toBe('line')
    // K22: parenthesized blank is not bare; bare blank carries data-inline-blank-bare="true"
    expect(container.querySelectorAll('[data-block="ex-k22"] [data-inline-blank-bare="true"]').length).toBe(1)
    expect(container.querySelectorAll('[data-block="ex-k22"] [data-inline-blank]').length).toBe(2)

    // K17: explicit columns-2 and columns-3 (with bogi without white card box)
    const k17Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k17',
          pageOrder: 1,
          pageLabel: '40',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-c2',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'columns-2',
              payload: {
                items: [
                  { itemId: 'c2-1', segments: [{ kind: 'blank', blankId: 'cb-1', acceptedAnswers: ['일'], size: 'xs' }] },
                  { itemId: 'c2-2', segments: [{ kind: 'blank', blankId: 'cb-2', acceptedAnswers: ['이'], size: 'xs' }] },
                ],
              },
            },
            {
              blockId: 'ex-c3',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'columns-3',
              payload: {
                items: [
                  {
                    itemId: 'c3-bogi',
                    sourceLabel: '보기',
                    assetId: 'img-bogi',
                    alt: 'Bogi clock',
                    segments: [{ kind: 'blank', blankId: 'cb-g', acceptedAnswers: ['오전 일곱 시'], given: true }],
                  },
                  {
                    itemId: 'c3-1',
                    sourceLabel: '(1)',
                    assetId: 'img-1',
                    alt: 'Clock 1',
                    segments: [{ kind: 'blank', blankId: 'cb-3', acceptedAnswers: ['오후 한 시'] }],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const { container: begC } = render(<EbookChapterRenderer document={k17Doc} host={makeHost()} volume={begVol} mode="crafted" />)
    expect(begC.querySelector('[data-fill-grid="columns-2"]')).not.toBeNull()
    expect(begC.querySelector('[data-fill-grid="columns-3"]')).not.toBeNull()
    // Inside columns-3, 보기 item has pill without .kgiu-bogi-box card
    expect(begC.querySelector('[data-block="ex-c3"] .kgiu-bogi-box')).toBeNull()
    expect(begC.querySelector('[data-block="ex-c3"] [data-bogi-item="true"] .kgiu-bogi-pill')?.textContent).toBe('보기')

    // K20 question heading, K21 split-columns, K23 prompt number without dot, A6 chapter-test solid white circle
    const kitDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-kit6',
          pageOrder: 1,
          pageLabel: '37',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'hq-1',
              kind: 'section-heading',
              appearance: 'question',
              payload: { level: 3, title: '몇 년? (What Year?)' },
            },
            {
              blockId: 'tbl-split',
              kind: 'cue-table',
              appearance: 'split-columns',
              payload: {
                headers: ['수 + 개', '→', '세는 말'],
                headerHidden: true,
                rows: [{ lineId: 'sp-1', cells: ['하나 + 개', '', '**한** 개'] }],
              },
            },
            {
              blockId: 'ex-k23',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '1. 다음 문장을 완성하십시오.',
                items: [{ itemId: 'k23-1', segments: [{ kind: 'blank', blankId: 'k23-b1', acceptedAnswers: ['답'] }] }],
              },
            },
          ],
        },
      ],
    }
    const { container: kitC } = render(<EbookChapterRenderer document={kitDoc} host={makeHost()} volume={begVol} mode="crafted" />)
    expect(kitC.querySelector('[data-kgiu-heading="question"] .kgiu-question-heading')?.textContent).toBe('몇 년? (What Year?)')
    expect(kitC.querySelector('[data-kgiu-table="split-columns"] .kgiu-split-arrow')?.textContent).toBe('→')
    expect(kitC.querySelector('[data-block="ex-k23"] [data-prompt-num="1"]')?.textContent).toBe('1')
    expect(kitC.querySelector('[data-block="ex-k23"] .kgiu-ex-prompt')?.textContent).toBe('다음 문장을 완성하십시오.')
  })

  it('UI-6 Group B: B6 single-col compare white card, B10 data-group-mid rows, B12 overlay top caption', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const bDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-b6',
          pageOrder: 1,
          pageLabel: '108',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'cmp-h',
              kind: 'section-heading',
              appearance: 'label-compare',
              frame: { frameId: 'f-cmp', kind: 'compare' },
              payload: { level: 3, title: "What's the Difference?" },
            },
            {
              blockId: 'cmp-note',
              kind: 'page-note',
              appearance: 'prose',
              frame: { frameId: 'f-cmp', kind: 'compare' },
              payload: { tone: 'info', body: '설명 문장입니다.' },
            },
            {
              blockId: 'tbl-b10',
              kind: 'cue-table',
              payload: {
                headers: ['분류', '품사', '형태', '기본형', '활용'],
                headerColumns: 2,
                rows: [
                  { lineId: 'g-r1', cells: [{ text: '긍정', rowSpan: 4 }, { text: 'A', rowSpan: 2 }, { text: '–아/어야', rowSpan: 2 }, '크다', '커야'] },
                  { lineId: 'g-r2', cells: ['작다', '작아야'] },
                  { lineId: 'g-r3', cells: [{ text: 'V', rowSpan: 2 }, { text: '–아/어야', rowSpan: 2 }, '가다', '가야'] },
                  { lineId: 'g-r4', cells: ['먹다', '먹어야'] },
                ],
              },
            },
            {
              blockId: 'dia-b12',
              kind: 'labeled-diagram',
              appearance: 'overlay',
              payload: {
                assetId: 'cal-img',
                alt: '달력 그림',
                caption: '2026년 5월 7일 목요일',
                hotspots: [],
              },
            },
          ],
        },
      ],
    }
    const { container } = render(<EbookChapterRenderer document={bDoc} host={makeHost()} volume={begVol} mode="crafted" />)
    expect(container.querySelector('[data-kgiu-compare-card="single"]')).not.toBeNull()
    const rows = container.querySelectorAll('[data-block="tbl-b10"] tbody tr')
    expect(rows[0]?.getAttribute('data-group-mid')).toBe('true')
    expect(rows[1]?.getAttribute('data-group-mid')).toBeNull()
    expect(rows[2]?.getAttribute('data-group-mid')).toBe('true')
    expect(rows[3]?.getAttribute('data-group-mid')).toBeNull()
    expect(container.querySelectorAll('[data-block="tbl-b10"] th[data-row-header-col="1"]').length).toBe(2)
    const diaChildren = Array.from(container.querySelectorAll('[data-block="dia-b12"] > div > *'))
    expect(diaChildren[0]?.getAttribute('data-diagram-caption')).toBe('top')
    expect(diaChildren[0]?.textContent).toBe('2026년 5월 7일 목요일')
  })

  it('K24: shows book-spacing note with eb-revealed-answer when correct only by ignoreWhitespace, hides on exact match', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const k24Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k24',
          pageOrder: 1,
          pageLabel: '38',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'ex-k24-fill',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q1',
                    sourceLabel: '(1)',
                    ignoreWhitespace: true,
                    segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['이천구 년 유월 육일'] }],
                  },
                  {
                    itemId: 'q2',
                    sourceLabel: '(2)',
                    ignoreWhitespace: true,
                    segments: [{ kind: 'blank', blankId: 'b2', acceptedAnswers: ['이천구 년 유월 육일'] }],
                  },
                ],
              },
            },
            {
              blockId: 'ex-k24-tbl',
              kind: 'exercise-table',
              exerciseVersion: 1,
              payload: {
                headers: ['날짜', '읽기'],
                rows: [
                  {
                    rowId: 'tr1',
                    cells: [
                      { kind: 'static', text: '2009.6.6' },
                      { kind: 'input', itemId: 'tc1', acceptedAnswers: ['이천구 년 유월 육일'], ignoreWhitespace: true },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const checkedHost = makeHost({
      answers: {
        'ex-k24-fill:b1': { value: { kind: 'text', value: '이천 구년 유월 육 일' }, exerciseVersion: 1, checked: true },
        'ex-k24-fill:b2': { value: { kind: 'text', value: '이천구 년 유월 육일' }, exerciseVersion: 1, checked: true },
        'ex-k24-tbl:tc1': { value: { kind: 'text', value: '이천 구년 유월 육 일' }, exerciseVersion: 1, checked: true },
      },
    })
    const { container } = render(<EbookChapterRenderer document={k24Doc} host={checkedHost} volume={begVol} mode="crafted" />)
    const noteB1 = container.querySelector('[data-spacing-note="b1"]')
    expect(noteB1).not.toBeNull()
    expect(noteB1?.classList.contains('eb-revealed-answer')).toBe(true)
    expect(noteB1?.textContent).toContain('이천구 년 유월 육일')
    const inputB1 = container.querySelector('[data-block="ex-k24-fill"] input[data-ebook-blank]')
    expect(inputB1?.getAttribute('aria-describedby')).toContain(noteB1?.id ?? '')
    expect(container.querySelector('[data-spacing-note="b2"]')).toBeNull()
    const noteTc1 = container.querySelector('[data-spacing-note="tc1"]')
    expect(noteTc1).not.toBeNull()
    expect(noteTc1?.classList.contains('eb-revealed-answer')).toBe(true)
    expect(noteTc1?.textContent).toContain('이천구 년 유월 육일')
  })
})

import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineEbookKit } from '../src/core/kit/builder.ts'
import { fallbackReadingCoreKit } from '../src/core/kit/reading/index.tsx'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '../src/core/renderer/index.ts'
import { type EbookAnswerValue, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { defaultStrategies } from '../src/core/strategies/defaults.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u10-2', chapterId: 'ch-u10-2', revisionId: 'rev-u10-2' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button', dataAction }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-action={dataAction}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} placeholder={placeholder} />
      ),
      Textarea: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} placeholder={placeholder} />
      ),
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

describe('UI-10 Phase 2 TDD: UO2-53 choice correction spoiler & US2-20 example-box default label', () => {
  it('UO2-53: hides choice correction when wrong and still retryable; shows when correct, locked, or revealed', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-uo2-53',
          pageOrder: 1,
          pageLabel: '42',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'ch-53',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '맞는 것을 고르세요.',
                items: [
                  {
                    itemId: 'q-53',
                    sourceLabel: '5',
                    prompt: '문제를 풀어 보세요.',
                    options: [
                      { optionId: 'o1', label: '오답 선택지' },
                      { optionId: 'o2', label: '정답 선택지' },
                    ],
                    correctOptionIds: ['o2'],
                    correction: '② 정답 선택지가 맞습니다.',
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const wrongChecked = {
      'ch-53:q-53': {
        value: { kind: 'choice', optionIds: ['o1'] } as EbookAnswerValue,
        checked: true,
        gradeStatus: 'incorrect' as const,
        exerciseVersion: 1,
      },
    }
    const { container, rerender } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ answers: wrongChecked })} volume={advVol} mode="crafted" />,
    )

    // State 1: wrong & still retryable -> MUST NOT leak correction
    expect(container.querySelector('[data-choice-correction="q-53"]')).toBeNull()

    // State 2: user clicks "Show answers" -> revealed & locked -> MUST show correction
    const revealBtn = container.querySelector('[data-action="reveal-answers"] button') as HTMLButtonElement
    expect(revealBtn).not.toBeNull()
    fireEvent.click(revealBtn)
    expect(container.querySelector('[data-choice-correction="q-53"]')?.textContent).toContain('② 정답 선택지가 맞습니다.')

    // State 3: fresh mount with correct answer -> MUST show correction
    const rightChecked = {
      'ch-53:q-53': {
        value: { kind: 'choice', optionIds: ['o2'] } as EbookAnswerValue,
        checked: true,
        gradeStatus: 'correct' as const,
        exerciseVersion: 1,
      },
    }
    rerender(<EbookChapterRenderer document={doc} host={makeHost({ answers: rightChecked })} volume={advVol} mode="crafted" />)
    expect(container.querySelector('[data-choice-correction="q-53"]')?.textContent).toContain('② 정답 선택지가 맞습니다.')

    // State 4: lockOnCheckBehavior kit (locked immediately even when incorrect) -> MUST show correction
    const lockedVol: EbookVolumeDefinition = {
      templateKey: 'test/locked-choice',
      templateVersion: 1,
      kitVersion: 2,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['exercise-choice'],
      modes: ['crafted', 'reading'],
      kit: defineEbookKit({ coreKit: fallbackReadingCoreKit, strategies: defaultStrategies }),
    }
    const lockedView = render(
      <EbookChapterRenderer document={doc} host={makeHost({ answers: wrongChecked })} volume={lockedVol} mode="crafted" />,
    )
    expect(lockedView.container.querySelector('[data-choice-correction="q-53"]')?.textContent).toContain('② 정답 선택지가 맞습니다.')
    lockedView.unmount()
  })

  it('US2-20: Core example-box without ExampleBox capability omits defaultLabel when appearance is present', () => {
    const plainKit = defineEbookKit({
      coreKit: {
        ...fallbackReadingCoreKit,
        ExampleFrame: ({ label, appearance, children }) => (
          <div data-test-frame="" data-appearance={appearance}>
            {label ? <span data-test-label="">{label}</span> : null}
            {children}
          </div>
        ),
      },
      strategies: defaultStrategies,
    })
    const plainVol: EbookVolumeDefinition = {
      templateKey: 'test/no-capability-kit',
      templateVersion: 1,
      kitVersion: 2,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['example-box'],
      modes: ['crafted', 'reading'],
      kit: plainKit,
    }
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'test/no-capability-kit',
      pages: [
        {
          pageId: 'p-us2-20',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-plain',
              kind: 'example-box',
              payload: { lines: [{ lineId: 'l1', text: '기본 예시입니다.' }] },
            },
            {
              blockId: 'ex-styled',
              kind: 'example-box',
              appearance: 'formula',
              payload: { lines: [{ lineId: 'l2', text: '공식 예시입니다.' }] },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={plainVol} mode="crafted" />)
    expect(container.querySelector('[data-block="ex-plain"] [data-test-label]')).not.toBeNull()
    expect(container.querySelector('[data-block="ex-styled"] [data-test-label]')).toBeNull()
  })

  it('UO2-47: progressiveMount prop mounts initial batch, mounts 0..target on initialTargetPageId, and resets on chapter switch', () => {
    const makeDoc = (prefix: string): EbookChapterDocument => ({
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: Array.from({ length: 20 }, (_, i) => ({
        pageId: `${prefix}-p${String(i + 1)}`,
        pageOrder: i + 1,
        pageLabel: String(i + 1),
        pageKind: 'lesson' as const,
        blocks: [
          {
            blockId: `${prefix}-b${String(i + 1)}`,
            kind: 'page-note' as const,
            payload: { tone: 'info' as const, body: `Page ${String(i + 1)}` },
          },
        ],
      })),
    })

    const docA = makeDoc('chA')
    const docB = makeDoc('chB')

    const { container, rerender } = render(
      <EbookChapterRenderer document={docA} host={makeHost()} volume={null} mode="reading" progressiveMount={true} />,
    )
    expect(container.querySelectorAll('[data-page-pending]').length).toBe(17)
    expect(container.querySelector('[data-block="chA-b3"]')).not.toBeNull()
    expect(container.querySelector('[data-block="chA-b14"]')).toBeNull()

    rerender(
      <EbookChapterRenderer
        document={docA}
        host={makeHost()}
        volume={null}
        mode="reading"
        progressiveMount={true}
        initialTargetPageId="chA-p14"
      />,
    )
    expect(container.querySelector('[data-block="chA-b14"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-page-pending]').length).toBe(6)

    rerender(
      <EbookChapterRenderer document={docB} host={makeHost()} volume={null} mode="reading" progressiveMount={true} />,
    )
    expect(container.querySelector('[data-block="chB-b3"]')).not.toBeNull()
    expect(container.querySelector('[data-block="chB-b14"]')).toBeNull()
    expect(container.querySelectorAll('[data-page-pending]').length).toBe(17)
  })

  it('UO2-4, UO2-5, UO2-15: table rowHasMergedSubgroupBelow handles vertical rowSpan vs horizontal colSpan, superscripts star, and marks scope=row rows', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-tbl',
          pageOrder: 1,
          pageLabel: '31',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'tbl-span',
              kind: 'cue-table',
              appearance: 'forms',
              payload: {
                headers: ['유형', '품사', '형태'],
                headerColumns: 2,
                rows: [
                  { lineId: 'r1', cells: [{ text: '평서형', rowSpan: 2 }, { text: 'A/V' }, { text: '–다면서' }] },
                  { lineId: 'r2', cells: [{ text: '★N' }, { text: '–(이)라면서' }] },
                  { lineId: 'r3', cells: [{ text: '의문형', colSpan: 2 }, { text: '★–(으)냐면서' }] },
                  { lineId: 'r4', cells: [{ text: '명령형', colSpan: 2 }, { text: '–(으)라면서' }] },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={advVol} mode="crafted" />)
    const trs = [...container.querySelectorAll('tbody tr')]
    // Row 0 -> Row 1: col 1 present in Row 1, NOT merged below
    expect(trs[0]?.getAttribute('data-group-mid')).toBeNull()
    // Row 1 -> Row 2: Row 2 has colSpan=2 on col 0 (horizontal merge!), MUST NOT hide divider below Row 1
    expect(trs[1]?.getAttribute('data-group-mid')).toBeNull()
    // Row 2 -> Row 3: Row 3 has colSpan=2 on col 0 (horizontal merge!), MUST NOT hide divider below Row 2
    expect(trs[2]?.getAttribute('data-group-mid')).toBeNull()
    // Row with scope=row gets data-has-row-header="true"
    expect(trs[2]?.getAttribute('data-has-row-header')).toBe('true')
    // UO2-5: star wrapped in <sup class="kgiu-star-mark">
    expect(container.querySelectorAll('sup.kgiu-star-mark').length).toBe(2)
  })

  it('UO2-6, UO2-7, UO2-25, UO2-26: line break after line blank, 2-blank line path, given size/glue, per-blank passage score & contextual aria-label without spoiler', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-fill',
          pageOrder: 1,
          pageLabel: '37',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'f-u6',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '대화를 완성하세요.',
                items: [
                  {
                    itemId: 'i-u6',
                    lines: [
                      {
                        lineId: 'l-single-line',
                        speaker: '가',
                        segments: [
                          { kind: 'text', text: '태민 씨가 ' },
                          { kind: 'blank', blankId: 'b-line1', acceptedAnswers: ['특종이라면서'], size: 'line' },
                          { kind: 'text', text: ' 뛰어나갔어요.' },
                        ],
                      },
                      {
                        lineId: 'l-two-blanks',
                        speaker: '나',
                        segments: [
                          { kind: 'blank', blankId: 'b-two1', acceptedAnswers: ['가'], size: 'line' },
                          { kind: 'text', text: ' 그리고 ' },
                          { kind: 'blank', blankId: 'b-two2', acceptedAnswers: ['나'], size: 's' },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'f-pass',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                prompt: '빈칸에 알맞은 말을 쓰세요.',
                items: [
                  {
                    itemId: 'i-pass',
                    segments: [
                      { kind: 'blank', blankId: 'bg-0', label: '(1)', given: true, size: 'm', acceptedAnswers: ['미리 주어진 답'] },
                      { kind: 'text', text: '. 오늘은 ' },
                      { kind: 'blank', blankId: 'bp-1', label: '(2)', acceptedAnswers: ['맑아요'] },
                      { kind: 'text', text: ' 내일은 ' },
                      { kind: 'blank', blankId: 'bp-2', label: '(3)', acceptedAnswers: ['추워요'] },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'c-grp',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '고르세요.',
                items: [
                  {
                    itemId: 'cq-1',
                    sourceLabel: '1',
                    prompt: '질문 내용',
                    options: [
                      { optionId: 'co1', label: '보기 가' },
                      { optionId: 'co2', label: '보기 나' },
                    ],
                    correctOptionIds: ['co1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const answers = {
      'f-pass:bp-1': { value: { kind: 'text', value: '맑아요' } as EbookAnswerValue, checked: true, gradeStatus: 'correct' as const, exerciseVersion: 1 },
      'f-pass:bp-2': { value: { kind: 'text', value: '더워요' } as EbookAnswerValue, checked: true, gradeStatus: 'incorrect' as const, exerciseVersion: 1 },
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost({ answers })} volume={advVol} mode="crafted" />)

    // UO2-6: single line blank with trailing text emits eb-f-line-break; 2-blank line does NOT
    expect(container.querySelectorAll('[data-block="f-u6"] .eb-f-line-break').length).toBe(1)

    // UO2-25: passage with 2 labeled blanks scores 1/2 (not 0/1) and shows blank labels on status badges
    const statusLive = container.querySelector('[data-block="f-pass"] [role="status"]')?.textContent ?? ''
    expect(statusLive).toContain('1/2')
    const statusBadges = container.querySelector('[data-block="f-pass"] .eb-f-status')?.textContent ?? ''
    expect(statusBadges).toContain('(2)')
    expect(statusBadges).toContain('(3)')

    // UO2-26: blank aria-label combines label + context, NEVER leaks given answer or correct answer
    const inputs = [...container.querySelectorAll('[data-block="f-pass"] input[data-ebook-blank]')]
    const label0 = inputs[0]?.getAttribute('aria-label') ?? ''
    expect(label0).toContain('(2)')
    expect(label0).toContain('오늘은')
    expect(label0).not.toContain('미리 주어진 답')
    expect(label0).not.toContain('맑아요')

    // UO2-26: KGIU choice option list ALWAYS has role="group" + aria-labelledby pointing to stem
    const choiceGroup = container.querySelector('[data-block="c-grp"] [role="group"][aria-labelledby]')
    expect(choiceGroup).not.toBeNull()
    const labelledEl = container.querySelector(`#${choiceGroup!.getAttribute('aria-labelledby')!}`)
    expect(labelledEl?.textContent).toContain('질문 내용')
  })

  it('UO2-10, UO2-16, UO2-19, C3 & Lead note-in-exercise-page fix', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const intVol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')

    // Lead fix (Advanced/Intermediate hideExerciseTranslationsByDefault): note frame inside pageKind="exercise" shows EN by default with NO toggle; note inside exercise frame still hides behind toggle
    const noteOnExDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-note-ex',
          pageOrder: 1,
          pageLabel: '18',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'n-in-note',
              kind: 'page-note',
              appearance: 'prose',
              frame: { frameId: 'fr-note', kind: 'note' },
              payload: { tone: 'info', marker: '1', body: '참고 설명입니다.' },
            },
            {
              blockId: 'ex-under-n',
              kind: 'example-box',
              appearance: 'prose',
              frame: { frameId: 'fr-note', kind: 'note' },
              payload: { lines: [{ lineId: 'l-un', text: '예시 문장' }] },
            },
            {
              blockId: 'n-in-ex',
              kind: 'page-note',
              appearance: 'prose',
              frame: { frameId: 'fr-ex', kind: 'exercise' },
              payload: { tone: 'info', body: '연습 안내입니다.' },
            },
          ],
        },
      ],
    }

    const advView = render(
      <EbookChapterRenderer
        document={noteOnExDoc}
        host={makeHost({
          translations: {
            'note:n-in-note': 'Note translation visible by default.',
            'note:n-in-ex': 'Exercise lead translation hidden.',
          },
        })}
        volume={advVol}
        mode="crafted"
      />,
    )
    expect(advView.container.querySelector('[data-block="n-in-note"]')?.textContent).toContain('Note translation visible by default.')
    expect(advView.container.querySelector('[data-kgiu-tr-toggle="n-in-note"]')).toBeNull()
    expect(advView.container.querySelector('[data-block="n-in-ex"]')?.textContent).not.toContain('Exercise lead translation hidden.')
    expect(advView.container.querySelector('[data-kgiu-tr-toggle="n-in-ex"]')).not.toBeNull()
    expect(advView.container.querySelector('[data-kgiu-under-marker="true"] [data-block="ex-under-n"]')).not.toBeNull()
    advView.unmount()

    // UO2-16: Beginner gallery puts caption ABOVE image and strips duplicated ① from EN line
    const begGalDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-gal',
          pageOrder: 1,
          pageLabel: '28',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'gal-beg',
              kind: 'illustration-gallery',
              appearance: 'grid-4',
              payload: {
                items: [{ itemId: 'gi-1', assetId: 'img-1', alt: '그림', caption: '① 책상 위' }],
              },
            },
          ],
        },
      ],
    }
    const begView = render(
      <EbookChapterRenderer
        document={begGalDoc}
        host={makeHost({ translations: { 'item:gi-1': '① on top of the desk' } })}
        volume={begVol}
        mode="crafted"
      />,
    )
    const galCap = begView.container.querySelector('[data-kgiu-gallery-cap="above"]')
    expect(galCap).not.toBeNull()
    expect(galCap?.querySelector('[lang="en"]')?.textContent).toBe('on top of the desk')
    begView.unmount()

    // UO2-19: chapter-test single-item choice puts visual number on prompt row while keeping sr-only item number
    const testDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p-t190',
          pageOrder: 1,
          pageLabel: '190',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'tc-q4',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '다음 중 밑줄 친 곳에 적당한 대답을 고르세요.',
                items: [
                  {
                    itemId: 'tc-q4-i1',
                    sourceLabel: '4',
                    lines: [{ lineId: 'l1', speaker: '가', text: '{{blank}}.' }],
                    options: [
                      { optionId: 'o1', label: '춥지 않아야 갈 수 있을 거예요' },
                      { optionId: 'o2', label: '춥지 않은데도 갈 수 있을 거예요' },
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
    const intView = render(<EbookChapterRenderer document={testDoc} host={makeHost()} volume={intVol} mode="crafted" />)
    expect(intView.container.querySelector('[data-kgiu-test-qnum="4"]')).not.toBeNull()
    expect(intView.container.querySelector('[data-item-label="4"] .sr-only')?.textContent).toBe('4')
    expect(intView.container.querySelector('[data-choice-layout="kgiu-2col"]')).not.toBeNull()
    intView.unmount()
  })
})

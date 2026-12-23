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
})

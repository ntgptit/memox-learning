import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u11-a', chapterId: 'ch-u11-a', revisionId: 'rev-u11-a' },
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

describe('UI-11 Section A: US2-3, UO2-28/US2-25, US2-26, US2-36, TC 59-61, K51, K52', () => {
  it('US2-3, UO2-28/US2-25, US2-26, US2-36, TC 59-61, K51, K52 render expected DOM structures', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const intVol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(begVol && intVol && advVol).toBeTruthy()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '59',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'ch-stemless',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'cq1',
                    sourceLabel: '1',
                    options: [
                      { optionId: 'o1', label: '① 맞아요' },
                      { optionId: 'o2', label: '② 틀려요' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
            {
              blockId: 'tbl-cmp3',
              kind: 'cue-table',
              appearance: 'compare-table',
              payload: {
                headers: ['A', 'B', 'C'],
                rows: [{ lineId: 'r1', cells: ['c1', 'c2', 'c3'] }],
              },
            },
            {
              blockId: 'tbl-cmp2',
              kind: 'cue-table',
              appearance: 'compare-table',
              payload: {
                headers: ['X', 'Y'],
                rows: [{ lineId: 'r2', cells: ['x1', 'y1'] }],
              },
            },
            {
              blockId: 'diag-zoom',
              kind: 'labeled-diagram',
              appearance: 'numbers',
              payload: {
                assetId: 'img-scene',
                alt: '교실 그림',
                zoomable: true,
                hotspots: [{ itemId: 'hs1', label: '책상', marker: '1', x: 20, y: 30 }],
              },
            },
            {
              blockId: 'match-punct',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                leftItems: [
                  { itemId: 'ml1', label: '비가 많이 와요.' },
                  { itemId: 'ml2', label: '눈이 와요?' },
                ],
                rightOptions: [
                  { optionId: 'mr1', label: '우산을 쓰세요.' },
                  { optionId: 'mr2', label: '장갑을 끼세요!' },
                ],
                pairs: [
                  { itemId: 'ml1', optionId: 'mr1' },
                  { itemId: 'ml2', optionId: 'mr2' },
                ],
              },
            },
            {
              blockId: 'ex-tc59',
              kind: 'example-box',
              appearance: 'prose',
              payload: { columns: 2,
                lines: [
                  { lineId: 'd1', speaker: '가', text: '주말에 영화 볼까?', groupStart: true },
                  { lineId: 'd2', speaker: '가', text: '내일 도서관에 갈 거니?' },
                  { lineId: 'd3', speaker: '나', text: '응, 그래.' },
                  { lineId: 'd4', speaker: '나', text: '아니, 안 갈 거야.' },
                ],
              },
            },
            {
              blockId: 'pic-mat',
              kind: 'illustration',
              payload: { assetId: 'img-mat', alt: '보기 그림' },
            },
            {
              blockId: 'fill-ex-first-1col',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'example-first',
              payload: {
                materialBlockIds: ['pic-mat'],
                items: [
                  { itemId: 'bogi', sourceLabel: '보기', segments: [{ kind: 'blank', blankId: 'bb0', acceptedAnswers: ['예'], given: true }] },
                  { itemId: 'fq1', segments: [{ kind: 'blank', blankId: 'fb1', acceptedAnswers: ['가'] }] },
                  { itemId: 'fq2', segments: [{ kind: 'blank', blankId: 'fb2', acceptedAnswers: ['나'] }] },
                ],
              },
            },
            {
              blockId: 'cmp-c1',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-3c', kind: 'compare', column: 1 },
              payload: { title: 'Col 1' },
            },
            {
              blockId: 'cmp-c2',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-3c', kind: 'compare', column: 2 },
              payload: { title: 'Col 2' },
            },
            {
              blockId: 'cmp-c3',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-3c', kind: 'compare', column: 3 },
              payload: { title: 'Col 3' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={intVol!}
        host={makeHost({
          answers: {
            'ch-stemless:cq1': { value: { kind: 'choice', optionIds: ['o2'] }, checked: true, exerciseVersion: 1 },
          },
        })}
        progressiveMount={false}
      />,
    )

    // US2-3: stemless choice renders mobile badge inside number row
    expect(container.querySelector('[data-block="ch-stemless"] [data-choice-num-row] [data-choice-mobile-badge]')).not.toBeNull()

    // UO2-28 / US2-25: 3-col compare-table has stacked cards; 2-col does not
    expect(container.querySelectorAll('[data-block="tbl-cmp3"] [data-kgiu-compare-stack-col]')).toHaveLength(3)
    expect(container.querySelector('[data-block="tbl-cmp2"] [data-kgiu-compare-stacked]')).toBeNull()

    // US2-26: zoomable labeled-diagram wraps overlay in focusable scroll region
    const zoomRegion = container.querySelector('[data-block="diag-zoom"] [data-zoom-scroll="true"]')
    expect(zoomRegion?.getAttribute('tabindex')).toBe('0')

    // US2-36: match announcement strips trailing punctuation (no double period "..")
    const leftBtn = container.querySelector('[data-match-left="ml1"] button') as HTMLButtonElement
    const rightBtn = container.querySelector('[data-match-right="mr1"] button') as HTMLButtonElement
    fireEvent.click(leftBtn)
    fireEvent.click(rightBtn)
    const statusText = container.querySelector('[data-block="match-punct"] [role="status"]')?.textContent ?? ''
    expect(statusText).toContain('비가 많이 와요')
    expect(statusText).toContain('우산을 쓰세요')
    expect(statusText).not.toContain('..')

    // TC 59-61: interleaved 가 가 나 나 is reordered into two 가 나 dialogue units in DOM
    const dialogueUnits = [...container.querySelectorAll('[data-block="ex-tc59"] [data-example-dialogue="true"]')]
    expect(dialogueUnits).toHaveLength(2)
    expect(dialogueUnits[0]?.textContent).toContain('주말에 영화 볼까?')
    expect(dialogueUnits[0]?.textContent).toContain('응, 그래.')
    expect(dialogueUnits[1]?.textContent).toContain('내일 도서관에 갈 거니?')
    expect(dialogueUnits[1]?.textContent).toContain('아니, 안 갈 거야.')

    // K51: example-first without columns renders single column (no data-fill-grid)
    expect(container.querySelector('[data-block="fill-ex-first-1col"] [data-fill-grid]')).toBeNull()

    // K52: 3-col compare frame renders 3 column containers
    expect(container.querySelectorAll('[data-frame-id="f-3c"] [data-frame-column]')).toHaveLength(3)
  })
})

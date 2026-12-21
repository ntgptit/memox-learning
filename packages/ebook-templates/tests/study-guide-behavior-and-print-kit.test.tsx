import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { formatDefaultEbookMessage, type EbookAnswerState, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/host/runtime-host.ts'
import { EbookChapterRenderer } from '../src/core/renderer/ebook-chapter-renderer.tsx'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { topikRecipeVolume } from '../src/volumes/topik/topik-2-recipe/index.ts'

function createMockEbookHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb', chapterId: 'ch', revisionId: 'rev' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, ariaPressed, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} aria-pressed={ariaPressed}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, disabled, ariaLabel }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} />
      ),
      Textarea: ({ value, onChange, disabled, ariaLabel }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} />
      ),
    },
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: () => undefined,
    onCheckBlock: () => undefined,
    onRequestResetBlock: () => undefined,
    savedVocabKeys: new Set<string>(),
    onOpenVocab: () => undefined,
    onPlayAudio: () => undefined,
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
})

function buildWorkedExampleDoc(): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    chapterAccent: 'primary',
    pages: [
      {
        pageId: 'p-worked',
        pageOrder: 1,
        pageLabel: '127',
        side: 'right',
        pageKind: 'practice',
        studyGuideMode: 'worked-example',
        evidenceLinks: [
          {
            linkId: 'lnk-1',
            fromAnchor: 'option:q1:o1',
            toAnchors: ['chart:c1:a'],
            side: 'left',
            verdict: 'incorrect',
            label: '(X)',
            targetSummary: '개인의 발전 7%',
          },
          {
            linkId: 'lnk-2',
            fromAnchor: 'option:q1:o2',
            toAnchors: ['chart:c1:b', 'chart:c1:c'],
            side: 'left',
            verdict: 'incorrect',
            label: '(X)',
          },
          {
            linkId: 'lnk-4',
            fromAnchor: 'option-end:q1:o4',
            toAnchors: ['chart:c1:d'],
            side: 'right',
            verdict: 'incorrect',
            label: '(X)',
          },
        ],
        blocks: [
          {
            kind: 'section-heading',
            blockId: 'sh-1',
            payload: { title: '읽기 10번 | 기출문제', subtitle: '비교', level: 2 },
          },
          {
            kind: 'chart',
            blockId: 'c1',
            fallbackText: '직업 선택의 기준 원그래프',
            payload: {
              chartType: 'pie',
              title: '직업 선택의 기준',
              unit: '%',
              captionBadge: '미혼 남녀 대상',
              categories: [
                { categoryId: 'a', label: '개인의 발전' },
                { categoryId: 'b', label: '월급' },
                { categoryId: 'c', label: '적성' },
                { categoryId: 'd', label: '근무 조건' },
              ],
              series: [{ seriesId: 's1', label: '비율', values: [7, 12, 13, 48] }],
            },
          },
          {
            kind: 'exercise-choice',
            blockId: 'ex-1',
            exerciseVersion: 1,
            payload: {
              prompt: '[1~2] 다음 글 또는 도표의 내용과 같은 것을 고르십시오.',
              items: [
                {
                  itemId: 'q1',
                  sourceCitation: 'TOPIK Ⅱ 〈52회 읽기 10번〉',
                  materialBlockIds: ['c1'],
                  options: [
                    { optionId: 'o1', label: '① 개인의 발전이 가장 많다.' },
                    { optionId: 'o2', label: '② 월급과 적성의 비율이 같다.' },
                    { optionId: 'o3', label: '③ 개인의 발전보다 월급이 많다.' },
                    { optionId: 'o4', label: '④ 근무 조건이 전체의 반을 넘는다.' },
                  ],
                  correctOptionIds: ['o3'],
                },
              ],
            },
          },
          {
            kind: 'page-note',
            blockId: 'n-1',
            region: 'right-col',
            payload: {
              tone: 'info',
              title: '해설',
              body: '정답은 ③번\n❸ 60대 < 40대 정답\n==b:(경우가 있다). not B==',
            },
          },
          {
            kind: 'exercise-choice',
            blockId: 'ex-2',
            exerciseVersion: 1,
            payload: {
              items: [
                {
                  itemId: 'q2',
                  choiceLayout: 'row',
                  options: [
                    { optionId: 'o21', label: '① 비록' },
                    { optionId: 'o22', label: '② 물론' },
                    { optionId: 'o23', label: '③ 만약' },
                    { optionId: 'o24', label: '④ 과연' },
                  ],
                  correctOptionIds: ['o23'],
                },
              ],
            },
          },
          {
            kind: 'page-note',
            blockId: 'n-2',
            region: 'right-col',
            payload: {
              tone: 'info',
              continuation: true,
              body: '정답은 ③번',
            },
          },
        ],
      },
    ],
  }
}

describe('StudyGuideContext & TOPIK print-fidelity kit', () => {
  it('shows worked-example guide by default, renders solid ╭── [해설] frame with 2.1fr ratio, ❸ breakdown, sourceCitation, row choices, and toggles cleanly', () => {
    const host = createMockEbookHost()
    const { container } = render(
      <EbookChapterRenderer document={buildWorkedExampleDoc()} host={host} volume={topikRecipeVolume} />,
    )

    const guideRoot = container.querySelector('[data-study-guide]')
    expect(guideRoot?.getAttribute('data-study-guide')).toBe('visible')

    const regionRow = container.querySelector('[data-region-row]')
    expect(regionRow?.className).toContain('minmax(0,2.1fr)')
    expect(regionRow?.querySelector('[data-block="sh-1"]')).not.toBeNull()

    const haeseol = container.querySelector('.tr-haeseol-start')
    expect(haeseol).not.toBeNull()
    expect(haeseol?.className).not.toContain('border-dashed')
    expect(haeseol?.className).toContain('sm:rounded-tl-[20px]')

    const desktopCapPill = container.querySelector('[data-region-header-cap="true"] .tr-haeseol-pill')
    expect(desktopCapPill?.textContent).toBe('해설')
    expect(desktopCapPill?.className).toContain('sm:-translate-y-1/2')

    const note1Aside = container.querySelector('[data-block="n-1"] .tr-haeseol')
    expect(note1Aside?.className).toContain('sm:pt-11')
    expect(note1Aside?.querySelector('.tr-haeseol-pill')?.className).toContain('sm:hidden')
    expect(container.querySelector('[data-block="n-2"] .tr-haeseol-pill')).toBeNull()

    const answers = [...container.querySelectorAll('.tr-answer')].map((el) => el.textContent)
    expect(answers).toContain('❸')
    expect(answers).toContain('정답')
    expect(answers).not.toContain('60대 < 40대')

    expect(container.querySelector('[data-source-citation]')?.textContent).toBe('TOPIK Ⅱ 〈52회 읽기 10번〉')
    expect(container.querySelector('[data-chart-caption-badge]')?.textContent).toContain('미혼 남녀 대상')

    const rowChoices = container.querySelector('[data-choice-layout="options-row"]')
    expect(rowChoices).not.toBeNull()
    expect(rowChoices?.querySelector('button')?.className).not.toContain('-ml-2.5')

    expect(container.querySelector('[data-evidence-anchor="option:q1:o1"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-anchor="option-end:q1:o4"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-anchor="chart:c1:a"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-evidence-mobile-chips]').length).toBeGreaterThan(0)

    const toggleBtn = container.querySelector('.eb-study-guide-toggle') as HTMLButtonElement
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(toggleBtn)
    expect(guideRoot?.getAttribute('data-study-guide')).toBe('hidden')
    expect(container.querySelectorAll('[data-study-guide-masked="true"]').length).toBe(2)
    expect(container.querySelectorAll('[data-evidence-mobile-chips]').length).toBe(0)
  })

  it('enforces per-block after-check unlock, ignores outdated answers, re-hides on reset, and provides manual fallback on open writing pages', () => {
    const afterCheckDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-drill',
          pageOrder: 1,
          pageLabel: '128',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          blocks: [
            {
              kind: 'exercise-choice',
              blockId: 'b1',
              exerciseVersion: 2,
              payload: {
                items: [
                  {
                    itemId: 'i1',
                    options: [
                      { optionId: 'a', label: '① 가' },
                      { optionId: 'b', label: '② 나' },
                    ],
                    correctOptionIds: ['a'],
                  },
                ],
              },
            },
            {
              kind: 'page-note',
              blockId: 'note-b1',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '정답은 ①번' },
            },
            {
              kind: 'exercise-choice',
              blockId: 'b2',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i2',
                    options: [
                      { optionId: 'c', label: '① 다' },
                      { optionId: 'd', label: '② 라' },
                    ],
                    correctOptionIds: ['c'],
                  },
                ],
              },
            },
            {
              kind: 'page-note',
              blockId: 'note-b2',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '정답은 ①번' },
            },
          ],
        },
      ],
    }

    const renderWithAnswers = (answers: Record<string, EbookAnswerState>) =>
      render(<EbookChapterRenderer document={afterCheckDoc} host={createMockEbookHost({ answers })} volume={topikRecipeVolume} />)

    const r1 = renderWithAnswers({
      'b1:i1': { value: { kind: 'choice', optionIds: ['a'] }, exerciseVersion: 1, checked: true, outdated: true },
    })
    expect(r1.container.querySelectorAll('[data-study-guide-masked="true"]')).toHaveLength(2)
    r1.unmount()

    const r2 = renderWithAnswers({
      'b1:i1': { value: { kind: 'choice', optionIds: ['a'] }, exerciseVersion: 2, checked: true },
    })
    expect(r2.container.querySelector('[data-block="note-b1"] [data-study-guide-masked="true"]')).toBeNull()
    expect(r2.container.querySelector('[data-block="note-b2"] [data-study-guide-masked="true"]')).not.toBeNull()
    r2.unmount()

    const r3 = renderWithAnswers({
      'b1:i1': { value: { kind: 'choice', optionIds: ['a'] }, exerciseVersion: 2, checked: false },
    })
    expect(r3.container.querySelectorAll('[data-study-guide-masked="true"]')).toHaveLength(2)
    r3.unmount()

    const openWriteDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-open',
          pageOrder: 1,
          pageLabel: '136',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          blocks: [
            {
              kind: 'exercise-write',
              blockId: 'w-open',
              exerciseVersion: 1,
              payload: { surface: 'notebook', items: [{ itemId: 'wo1', minChars: 200, maxChars: 300 }] },
            },
          ],
        },
      ],
    }
    const r4 = render(<EbookChapterRenderer document={openWriteDoc} host={createMockEbookHost()} volume={topikRecipeVolume} />)
    const fallbackToggle = r4.container.querySelector('.eb-study-guide-toggle') as HTMLButtonElement
    expect(fallbackToggle).not.toBeNull()
    expect(fallbackToggle.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(fallbackToggle)
    expect(fallbackToggle.getAttribute('aria-pressed')).toBe('true')
  })

  it('renders print-fidelity opener, recipe-example group, two-tone headphone, 4-tier exam-cover, wongoji model grid with 2-digit packing, and Ranking 10 ribbon', () => {
    const printDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-open',
          pageOrder: 1,
          pageLabel: '126',
          side: 'left',
          pageKind: 'chapter-opener',
          blocks: [
            { kind: 'section-heading', blockId: 'h1', payload: { level: 1, badge: '7', title: '그래프' } },
            { kind: 'page-note', blockId: 'tip1', payload: { tone: 'tip', body: '① 그래프의 제목을 읽는다.' } },
            { kind: 'example-box', blockId: 'exb1', payload: { label: '<그래프>', lines: [{ lineId: 'l1', text: '★ 읽지 말고 확인합시다.' }] } },
            {
              kind: 'cue-table',
              blockId: 'rk1',
              payload: {
                caption: 'Ranking 10',
                headers: ['순위', '표현'],
                rows: [{ lineId: 'r1', cells: ['01', '증가하다'] }],
              },
            },
            {
              kind: 'exercise-choice',
              blockId: 'aud1',
              exerciseVersion: 1,
              payload: {
                prompt: '다음을 듣고 알맞은 것을 고르십시오.',
                audioCue: { cueId: 'cue-18', label: 'CD1 TRACK 18', trackKey: 'cd1-track-18' },
                items: [
                  {
                    itemId: 'a1',
                    options: [
                      { optionId: 'ao1', label: '① 가' },
                      { optionId: 'ao2', label: '② 나' },
                    ],
                    correctOptionIds: ['ao1'],
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p-write',
          pageOrder: 2,
          pageLabel: '134',
          side: 'left',
          pageKind: 'practice',
          studyGuideMode: 'worked-example',
          blocks: [
            {
              kind: 'exercise-write',
              blockId: 'w-model',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [
                  {
                    itemId: 'wm1',
                    minChars: 200,
                    maxChars: 300,
                    sampleAnswer: '[[org|(결혼문화연구소)]] 20대 80%',
                    displayModelInGrid: true,
                    sourceCitation: 'TOPIK Ⅱ 〈52회 쓰기 53번〉',
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p-cover',
          pageOrder: 3,
          pageLabel: '139',
          side: 'right',
          pageKind: 'exam-cover',
          blocks: [
            {
              kind: 'section-heading',
              blockId: 'cov1',
              payload: { level: 1, title: '실전모의고사', subtitle: 'TOPIK Ⅱ (3급) · 듣기, 쓰기, 읽기' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={printDoc} host={createMockEbookHost()} volume={topikRecipeVolume} />,
    )

    expect(container.querySelector('.tr-opener-scrim')).toBeNull()
    expect(container.querySelector('.tr-chapter-num')?.textContent).toBe('7')
    expect(container.querySelector('[data-tr-recipe-group]')).not.toBeNull()
    expect(container.querySelector('[data-tr-ranking="true"] .tr-rank-num')?.textContent).toBe('01')

    const headphoneSvg = container.querySelector('[data-tr-audio="headphone"] svg')
    expect(headphoneSvg?.querySelector('path')?.getAttribute('stroke')).toContain('--tr-headphone-arch')
    expect(headphoneSvg?.querySelector('rect')?.getAttribute('fill')).toContain('--tr-track')

    expect(container.querySelector('[data-wongoji-model="true"]')).not.toBeNull()
    expect(container.querySelector('[data-wongoji-model="true"] textarea')).toBeNull()
    expect(container.querySelector('[data-evidence-anchor="inline:org"]')).not.toBeNull()
    const cellTexts = [...container.querySelectorAll('[data-wongoji-model="true"] [data-wongoji-cell]')].map((c) => c.textContent)
    expect(cellTexts).toContain('20')
    expect(cellTexts).toContain('80')

    const toggleWrite = container.querySelector('[data-page-id="p-write"] .eb-study-guide-toggle') as HTMLButtonElement
    fireEvent.click(toggleWrite)
    expect(container.querySelector('[data-page-id="p-write"] textarea')).not.toBeNull()

    const cover = container.querySelector('[data-tr-page="exam-cover"]')
    expect(cover?.querySelector('h1')?.textContent).toBe('실전모의고사')
    expect(cover?.querySelector('.tr-exam-cover-level')?.textContent).toBe('TOPIK Ⅱ (3급)')
    expect(cover?.querySelector('.tr-exam-cover-skills')?.textContent).toBe('듣기, 쓰기, 읽기')
    expect(cover?.querySelector('[data-running-footer]')).toBeNull()
  })

  it('masks after-check explanations in core Reading mode, requires all items in a multi-item block to be checked, and fixes partial-check toggle, reset, and open exercise-table fallback', () => {
    const multiItemDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-guard',
          pageOrder: 1,
          pageLabel: '128',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          blocks: [
            {
              kind: 'exercise-choice',
              blockId: 'ex-multi',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q1',
                    options: [
                      { optionId: 'o1', label: '① 가' },
                      { optionId: 'o2', label: '② 나' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                  {
                    itemId: 'q2',
                    options: [
                      { optionId: 'o3', label: '① 다' },
                      { optionId: 'o4', label: '② 라' },
                    ],
                    correctOptionIds: ['o3'],
                  },
                ],
              },
            },
            {
              kind: 'page-note',
              blockId: 'note-multi',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_MULTI_ANSWER' },
            },
            {
              kind: 'exercise-choice',
              blockId: 'ex-second',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q3',
                    options: [
                      { optionId: 'o5', label: '① 마' },
                      { optionId: 'o6', label: '② 바' },
                    ],
                    correctOptionIds: ['o5'],
                  },
                ],
              },
            },
            {
              kind: 'page-note',
              blockId: 'note-second',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_SECOND_ANSWER' },
            },
          ],
        },
      ],
    }

    const readingRender = render(
      <EbookChapterRenderer document={multiItemDoc} host={createMockEbookHost()} volume={topikRecipeVolume} mode="reading" />,
    )
    expect(readingRender.container.textContent).not.toContain('SECRET_MULTI_ANSWER')
    expect(readingRender.container.textContent).not.toContain('SECRET_SECOND_ANSWER')
    expect(readingRender.container.querySelectorAll('[data-study-guide-masked="true"]')).toHaveLength(2)
    expect(readingRender.container.textContent).toContain('Complete the exercise and select Check')
    readingRender.unmount()

    const { container, rerender } = render(
      <EbookChapterRenderer document={multiItemDoc} host={createMockEbookHost()} volume={topikRecipeVolume} />,
    )
    expect(container.querySelector('[data-region-collapsed-aside="true"]')).not.toBeNull()
    expect(container.querySelector('.eb-study-guide-toggle')).toBeNull()

    rerender(
      <EbookChapterRenderer
        document={multiItemDoc}
        host={createMockEbookHost({
          answers: {
            'ex-multi:q1': { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1, checked: true },
          },
        })}
        volume={topikRecipeVolume}
      />,
    )
    expect(container.textContent).not.toContain('SECRET_MULTI_ANSWER')

    const checkedFirstAnswers: Record<string, EbookAnswerState> = {
      'ex-multi:q1': { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1, checked: true },
      'ex-multi:q2': { value: { kind: 'choice', optionIds: ['o3'] }, exerciseVersion: 1, checked: true },
    }
    rerender(
      <EbookChapterRenderer
        document={multiItemDoc}
        host={createMockEbookHost({ answers: checkedFirstAnswers })}
        volume={topikRecipeVolume}
      />,
    )
    expect(container.textContent).toContain('SECRET_MULTI_ANSWER')
    expect(container.textContent).not.toContain('SECRET_SECOND_ANSWER')

    const toggleBtn = container.querySelector('.eb-study-guide-toggle') as HTMLButtonElement
    expect(toggleBtn).not.toBeNull()
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(toggleBtn)
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('false')
    expect(container.textContent).not.toContain('SECRET_MULTI_ANSWER')

    rerender(<EbookChapterRenderer document={multiItemDoc} host={createMockEbookHost({ answers: {} })} volume={topikRecipeVolume} />)
    rerender(
      <EbookChapterRenderer
        document={multiItemDoc}
        host={createMockEbookHost({ answers: checkedFirstAnswers })}
        volume={topikRecipeVolume}
      />,
    )
    expect(container.textContent).toContain('SECRET_MULTI_ANSWER')

    const openTableDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-table',
          pageOrder: 1,
          pageLabel: '130',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          blocks: [
            {
              kind: 'exercise-table',
              blockId: 'et-open',
              exerciseVersion: 1,
              payload: {
                headers: ['항목', '메모'],
                rows: [{ rowId: 'r1', cells: [{ kind: 'static', text: '1' }, { kind: 'input', itemId: 'ti1' }] }],
              },
            },
            {
              kind: 'page-note',
              blockId: 'note-table',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'OPEN_TABLE_GUIDE' },
            },
          ],
        },
      ],
    }
    const openTableRender = render(
      <EbookChapterRenderer document={openTableDoc} host={createMockEbookHost()} volume={topikRecipeVolume} />,
    )
    const openToggle = openTableRender.container.querySelector('.eb-study-guide-toggle') as HTMLButtonElement
    expect(openToggle).not.toBeNull()
    expect(openTableRender.container.textContent).not.toContain('OPEN_TABLE_GUIDE')
    fireEvent.click(openToggle)
    expect(openTableRender.container.textContent).toContain('OPEN_TABLE_GUIDE')
  })

  it('enforces full wongoji packing rules, nested anchors, hides Check on model wongoji, renders visual option anchors and page-level mobile chips', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-w53',
          pageOrder: 1,
          pageLabel: '134',
          pageKind: 'practice',
          studyGuideMode: 'worked-example',
          evidenceLinks: [
            {
              linkId: 'lnk-w1',
              fromAnchor: 'inline:outer',
              toAnchors: ['inline:target'],
              side: 'top',
              tone: 'writing',
              targetSummary: '조사 기관',
            },
          ],
          blocks: [
            {
              kind: 'reading-passage',
              blockId: 'rp-w',
              payload: { paragraphs: [{ lineId: 'l1', text: '[[target|한국독서연구소]] ({{blank:㉠}})' }] },
            },
            {
              kind: 'exercise-write',
              blockId: 'ew-model',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [
                  {
                    itemId: 'w1',
                    displayModelInGrid: true,
                    sampleAnswer: " [[outer|한[[inner|국]]어]] 3,000명 cm TOPIK 끝.'",
                  },
                ],
              },
            },
            {
              kind: 'exercise-choice',
              blockId: 'ex-img',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'iq1',
                    options: [
                      { optionId: 'io1', label: '① 그림1', assetId: '00000000-0000-4000-8000-000000000001' },
                      { optionId: 'io2', label: '② 그림2', assetId: '00000000-0000-4000-8000-000000000002' },
                    ],
                    correctOptionIds: ['io1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={createMockEbookHost()} volume={topikRecipeVolume} />,
    )

    expect(container.querySelector('[data-block="ew-model"] button')).toBeNull()
    expect(container.querySelector('[data-evidence-anchor="inline:outer"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-anchor="inline:inner"]')).not.toBeNull()
    const cells = [...container.querySelectorAll('[data-wongoji-model="true"] [data-wongoji-cell]')].map((el) => el.textContent)
    expect(cells[0]).toBe(' ')
    expect(cells).toContain('3,')
    expect(cells).toContain('00')
    expect(cells).toContain('cm')
    expect(cells).toContain(".'")
    expect(cells).toContain('T')
    expect(cells).toContain('O')

    expect(container.querySelector('[data-inline-blank="㉠"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-anchor="option:iq1:io1"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-anchor="option-end:iq1:io1"]')).not.toBeNull()
    expect(container.querySelector('[data-evidence-mobile-chips="page"]')?.textContent).toContain('조사 기관')
  })

  it('prevents cross-block inline/link spoiler on partial after-check, preserves wongoji indent & multiline anchors after Zod parse, and emits pie anchors + chips in Reading mode', () => {
    const partialSpoilerRaw = {
      schemaVersion: 1 as const,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-cross',
          pageOrder: 1,
          pageLabel: '128',
          pageKind: 'practice',
          studyGuideMode: 'after-check' as const,
          evidenceLinks: [
            {
              linkId: 'lnk-cross',
              fromAnchor: 'option:qa:oa1',
              toAnchors: ['option:qb:ob1'],
              label: 'LEAK_CHIP',
              targetSummary: 'SECRET_CROSS_TARGET',
            },
          ],
          blocks: [
            {
              kind: 'reading-passage' as const,
              blockId: 'rp-shared',
              payload: { paragraphs: [{ lineId: 'rp-l1', text: '@A==a:SHARED_EVIDENCE==' }] },
            },
            {
              kind: 'exercise-choice' as const,
              blockId: 'ex-a',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'qa',
                    options: [
                      { optionId: 'oa1', label: '① A1' },
                      { optionId: 'oa2', label: '② A2' },
                    ],
                    correctOptionIds: ['oa1'],
                  },
                ],
              },
            },
            {
              kind: 'exercise-choice' as const,
              blockId: 'ex-b',
              region: 'right-col' as const,
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'qb',
                    options: [
                      { optionId: 'ob1', label: '① ==a:SECRETCHOICE== @B' },
                      { optionId: 'ob2', label: '② B2' },
                    ],
                    correctOptionIds: ['ob1'],
                  },
                ],
              },
            },
            {
              kind: 'page-note' as const,
              blockId: 'standalone-haeseol',
              payload: {
                tone: 'info' as const,
                title: '해설',
                body: 'STANDALONE_SECRET_ANSWER',
              },
            },
          ],
        },
        {
          pageId: 'p-zod-write',
          pageOrder: 2,
          pageLabel: '134',
          pageKind: 'practice',
          studyGuideMode: 'worked-example' as const,
          blocks: [
            {
              kind: 'exercise-write' as const,
              blockId: 'ew-zod',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook' as const,
                items: [
                  {
                    itemId: 'wz1',
                    displayModelInGrid: true,
                    sampleAnswer: '[[ml|한\n국]]어 한[[nl|\n글]]',
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const parsed = ebookChapterDocumentSchema.parse(partialSpoilerRaw)
    const answersAOnly: Record<string, EbookAnswerState> = {
      'ex-a:qa': { value: { kind: 'choice', optionIds: ['oa1'] }, exerciseVersion: 1, checked: true },
    }
    const crafted = render(
      <EbookChapterRenderer document={parsed} host={createMockEbookHost({ answers: answersAOnly })} volume={topikRecipeVolume} />,
    )
    const pageCross = crafted.container.querySelector('[data-page-id="p-cross"] [data-study-guide]')
    expect(pageCross?.getAttribute('data-study-guide')).toBe('hidden')
    expect(crafted.container.querySelector('[data-block="ex-a"]')?.getAttribute('data-study-guide-block')).toBe('visible')
    expect(crafted.container.querySelector('[data-block="ex-b"]')?.getAttribute('data-study-guide-block')).toBe('hidden')
    expect(crafted.container.textContent).not.toContain('LEAK_CHIP')
    expect(crafted.container.textContent).not.toContain('SECRET_CROSS_TARGET')
    expect(crafted.container.textContent).not.toContain('STANDALONE_SECRET_ANSWER')

    const zodCells = [...crafted.container.querySelectorAll('[data-page-id="p-zod-write"] [data-wongoji-cell]')].map((el) => el.textContent)
    expect(zodCells[0]).toBe(' ')
    expect(zodCells[1]).toBe('한')
    expect(crafted.container.querySelector('[data-page-id="p-zod-write"] [data-evidence-anchor="inline:ml"]')).not.toBeNull()
    expect(crafted.container.querySelector('[data-page-id="p-zod-write"] [data-evidence-anchor="inline:nl"]')).not.toBeNull()
    crafted.unmount()

    const readingEmpty = render(
      <EbookChapterRenderer document={parsed} host={createMockEbookHost({ answers: {} })} volume={topikRecipeVolume} mode="reading" />,
    )
    expect(readingEmpty.container.textContent).not.toContain('STANDALONE_SECRET_ANSWER')
    readingEmpty.unmount()

    for (const noteRegion of ['right-col', undefined] as const) {
      const matrixDoc = ebookChapterDocumentSchema.parse({
        schemaVersion: 1,
        templateKey: 'topik/topik-2-recipe',
        pages: [
          {
            pageId: 'p-matrix',
            pageOrder: 1,
            pageLabel: '129',
            pageKind: 'practice',
            studyGuideMode: 'after-check',
            evidenceLinks: [
              {
                linkId: 'lnk-b-self',
                fromAnchor: 'option:qb:ob1',
                toAnchors: ['inline:b-note'],
                label: 'CHIP_B_ONLY',
                targetSummary: 'TARGET_B_ONLY',
              },
            ],
            blocks: [
              {
                kind: 'exercise-choice',
                blockId: 'ex-a',
                exerciseVersion: 1,
                payload: {
                  items: [
                    {
                      itemId: 'qa',
                      options: [
                        { optionId: 'oa1', label: '① A1' },
                        { optionId: 'oa2', label: '② A2' },
                      ],
                      correctOptionIds: ['oa1'],
                    },
                  ],
                },
              },
              {
                kind: 'exercise-choice',
                blockId: 'ex-b',
                region: 'right-col',
                exerciseVersion: 1,
                payload: {
                  items: [
                    {
                      itemId: 'qb',
                      options: [
                        { optionId: 'ob1', label: '① B1' },
                        { optionId: 'ob2', label: '② B2' },
                      ],
                      correctOptionIds: ['ob1'],
                    },
                  ],
                },
              },
              {
                kind: 'page-note',
                blockId: 'note-b',
                ...(noteRegion ? { region: noteRegion } : {}),
                payload: {
                  tone: 'info',
                  title: '해설',
                  body: '[[b-note|2번 정답은 ①번입니다]]',
                },
              },
            ],
          },
        ],
      })

      const answersBOnly: Record<string, EbookAnswerState> = {
        'ex-b:qb': { value: { kind: 'choice', optionIds: ['ob1'] }, exerciseVersion: 1, checked: true },
      }
      for (const renderMode of ['crafted', 'reading'] as const) {
        const onlyA = render(
          <EbookChapterRenderer document={matrixDoc} host={createMockEbookHost({ answers: answersAOnly })} volume={topikRecipeVolume} mode={renderMode} />,
        )
        expect(onlyA.container.textContent).not.toContain('2번 정답은 ①번입니다')
        expect(onlyA.container.textContent).not.toContain('CHIP_B_ONLY')
        onlyA.unmount()

        const onlyB = render(
          <EbookChapterRenderer document={matrixDoc} host={createMockEbookHost({ answers: answersBOnly })} volume={topikRecipeVolume} mode={renderMode} />,
        )
        expect(onlyB.container.textContent).toContain('2번 정답은 ①번입니다')
        expect(onlyB.container.textContent).toContain('CHIP_B_ONLY')
        onlyB.unmount()
      }
    }

    const blankLineWriteDoc = ebookChapterDocumentSchema.parse({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-blank-line-anchor',
          pageOrder: 1,
          pageLabel: '135',
          pageKind: 'practice',
          studyGuideMode: 'worked-example',
          blocks: [
            {
              kind: 'exercise-write',
              blockId: 'ew-bl',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'wbl1', displayModelInGrid: true, sampleAnswer: '한[[bl|\n  \n국]]' }],
              },
            },
          ],
        },
      ],
    })
    const blRender = render(
      <EbookChapterRenderer document={blankLineWriteDoc} host={createMockEbookHost()} volume={topikRecipeVolume} />,
    )
    expect(blRender.container.querySelector('[data-evidence-anchor="inline:bl"]')).not.toBeNull()
    blRender.unmount()

    const boundaryDoc = ebookChapterDocumentSchema.parse({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-boundary',
          pageOrder: 1,
          pageLabel: '93',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          evidenceLinks: [
            {
              linkId: 'lnk-q20-proof',
              fromAnchor: 'option:q20:q20-o1',
              toAnchors: ['inline:proof20'],
              label: 'CHIP_Q20',
            },
          ],
          blocks: [
            {
              kind: 'exercise-choice',
              blockId: 'ex-19',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q19',
                    options: [
                      { optionId: 'q19-o1', label: '① 19A' },
                      { optionId: 'q19-o2', label: '② 19B' },
                    ],
                    correctOptionIds: ['q19-o1'],
                  },
                ],
              },
            },
            { kind: 'section-heading', blockId: 'sh-new', payload: { level: 2, title: '읽기 20번' } },
            { kind: 'reading-passage', blockId: 'rp-new', payload: { paragraphs: [{ lineId: 'l-new', text: '새 지문' }] } },
            {
              kind: 'page-note',
              blockId: 'note-20',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '[[proof20|20번 정답은 ①번입니다]]' },
            },
            {
              kind: 'exercise-choice',
              blockId: 'ex-20',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q20',
                    options: [
                      { optionId: 'q20-o1', label: '① 20A' },
                      { optionId: 'q20-o2', label: '② 20B' },
                    ],
                    correctOptionIds: ['q20-o1'],
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p-right-mat',
          pageOrder: 2,
          pageLabel: '134',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          evidenceLinks: [
            { linkId: 'lnk-a-mat', fromAnchor: 'option:qa:oa1', toAnchors: ['inline:mat-org'], label: 'LEAK_A_MAT' },
            { linkId: 'lnk-b-mat', fromAnchor: 'option:qb:ob1', toAnchors: ['inline:mat-org'], label: 'OWN_B_MAT' },
          ],
          blocks: [
            {
              kind: 'exercise-choice',
              blockId: 'ex-ma',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'qa',
                    options: [
                      { optionId: 'oa1', label: '① A1' },
                      { optionId: 'oa2', label: '② A2' },
                    ],
                    correctOptionIds: ['oa1'],
                  },
                ],
              },
            },
            {
              kind: 'cue-table',
              blockId: 'mat-b',
              region: 'right-col',
              payload: {
                headers: ['항목', '내용'],
                rows: [{ lineId: 'ml1', cells: ['기관', '[[mat-org|연구소]]'] }],
              },
            },
            {
              kind: 'exercise-choice',
              blockId: 'ex-mb',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'qb',
                    materialBlockIds: ['mat-b'],
                    options: [
                      { optionId: 'ob1', label: '① B1' },
                      { optionId: 'ob2', label: '② B2' },
                    ],
                    correctOptionIds: ['ob1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    })

    for (const renderMode of ['crafted', 'reading'] as const) {
      const only19 = render(
        <EbookChapterRenderer
          document={boundaryDoc}
          host={createMockEbookHost({
            answers: { 'ex-19:q19': { value: { kind: 'choice', optionIds: ['q19-o1'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(only19.container.textContent).not.toContain('20번 정답은 ①번입니다')
      expect(only19.container.textContent).not.toContain('CHIP_Q20')
      only19.unmount()

      const only20 = render(
        <EbookChapterRenderer
          document={boundaryDoc}
          host={createMockEbookHost({
            answers: { 'ex-20:q20': { value: { kind: 'choice', optionIds: ['q20-o1'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(only20.container.textContent).toContain('20번 정답은 ①번입니다')
      expect(only20.container.textContent).toContain('CHIP_Q20')
      only20.unmount()

      const onlyMatA = render(
        <EbookChapterRenderer
          document={boundaryDoc}
          host={createMockEbookHost({
            answers: { 'ex-ma:qa': { value: { kind: 'choice', optionIds: ['oa1'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(onlyMatA.container.textContent).not.toContain('LEAK_A_MAT')
      onlyMatA.unmount()

      const onlyMatB = render(
        <EbookChapterRenderer
          document={boundaryDoc}
          host={createMockEbookHost({
            answers: { 'ex-mb:qb': { value: { kind: 'choice', optionIds: ['ob1'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(onlyMatB.container.textContent).toContain('OWN_B_MAT')
      onlyMatB.unmount()
    }

    const sharedNotesDoc = ebookChapterDocumentSchema.parse({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-shared-mat',
          pageOrder: 1,
          pageLabel: '93',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          evidenceLinks: [
            { linkId: 'lnk-s19', fromAnchor: 'option:sq19:so19a', toAnchors: ['inline:sp19'], label: 'SH_19' },
            { linkId: 'lnk-s20', fromAnchor: 'inline:smat20', toAnchors: ['inline:sp20'], label: 'SH_20' },
          ],
          blocks: [
            { kind: 'section-heading', blockId: 'sh-s', payload: { level: 2, title: '읽기 19~20번' } },
            { kind: 'reading-passage', blockId: 'rp-s', payload: { paragraphs: [{ lineId: 'sl1', text: '공통 지문' }] } },
            {
              kind: 'page-note',
              blockId: 'shared-note-top',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '[[sp19|답19]] [[sp20|답20]]' },
            },
            {
              kind: 'exercise-choice',
              blockId: 'sex-19',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'sq19',
                    options: [
                      { optionId: 'so19a', label: '① 19A' },
                      { optionId: 'so19b', label: '② 19B' },
                    ],
                    correctOptionIds: ['so19a'],
                  },
                ],
              },
            },
            {
              kind: 'cue-table',
              blockId: 'smat-20',
              payload: {
                headers: ['항목', '내용'],
                rows: [{ lineId: 'sml1', cells: ['자료', '[[smat20|20자료]]'] }],
              },
            },
            {
              kind: 'exercise-choice',
              blockId: 'sex-20',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'sq20',
                    materialBlockIds: ['smat-20'],
                    options: [
                      { optionId: 'so20a', label: '① 20A' },
                      { optionId: 'so20b', label: '② 20B' },
                    ],
                    correctOptionIds: ['so20a'],
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p-shared-tail',
          pageOrder: 2,
          pageLabel: '94',
          pageKind: 'practice',
          studyGuideMode: 'after-check',
          evidenceLinks: [
            { linkId: 'lnk-t19', fromAnchor: 'option:tq19:to19a', toAnchors: ['inline:tp19'], label: 'TAIL_19' },
            { linkId: 'lnk-t20', fromAnchor: 'option:tq20:to20a', toAnchors: ['inline:tp20'], label: 'TAIL_20' },
          ],
          blocks: [
            {
              kind: 'exercise-choice',
              blockId: 'tex-19',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'tq19',
                    options: [
                      { optionId: 'to19a', label: '① 19A' },
                      { optionId: 'to19b', label: '② 19B' },
                    ],
                    correctOptionIds: ['to19a'],
                  },
                ],
              },
            },
            {
              kind: 'exercise-choice',
              blockId: 'tex-20',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'tq20',
                    options: [
                      { optionId: 'to20a', label: '① 20A' },
                      { optionId: 'to20b', label: '② 20B' },
                    ],
                    correctOptionIds: ['to20a'],
                  },
                ],
              },
            },
            {
              kind: 'page-note',
              blockId: 'shared-note-tail',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '[[tp19|꼬리답19]] [[tp20|꼬리답20]]' },
            },
          ],
        },
      ],
    })

    for (const renderMode of ['crafted', 'reading'] as const) {
      const onlyS19 = render(
        <EbookChapterRenderer
          document={sharedNotesDoc}
          host={createMockEbookHost({
            answers: { 'sex-19:sq19': { value: { kind: 'choice', optionIds: ['so19a'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(onlyS19.container.textContent).not.toContain('답20')
      expect(onlyS19.container.textContent).not.toContain('SH_19')
      onlyS19.unmount()

      const onlyT20 = render(
        <EbookChapterRenderer
          document={sharedNotesDoc}
          host={createMockEbookHost({
            answers: { 'tex-20:tq20': { value: { kind: 'choice', optionIds: ['to20a'] }, exerciseVersion: 1, checked: true } },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(onlyT20.container.textContent).not.toContain('꼬리답19')
      expect(onlyT20.container.textContent).not.toContain('TAIL_20')
      onlyT20.unmount()

      const bothChecked = render(
        <EbookChapterRenderer
          document={sharedNotesDoc}
          host={createMockEbookHost({
            answers: {
              'sex-19:sq19': { value: { kind: 'choice', optionIds: ['so19a'] }, exerciseVersion: 1, checked: true },
              'sex-20:sq20': { value: { kind: 'choice', optionIds: ['so20a'] }, exerciseVersion: 1, checked: true },
              'tex-19:tq19': { value: { kind: 'choice', optionIds: ['to19a'] }, exerciseVersion: 1, checked: true },
              'tex-20:tq20': { value: { kind: 'choice', optionIds: ['to20a'] }, exerciseVersion: 1, checked: true },
            },
          })}
          volume={topikRecipeVolume}
          mode={renderMode}
        />,
      )
      expect(bothChecked.container.textContent).toContain('답20')
      expect(bothChecked.container.textContent).toContain('꼬리답19')
      bothChecked.unmount()
    }

    const worked = buildWorkedExampleDoc()
    const readingWorked = render(
      <EbookChapterRenderer document={worked} host={createMockEbookHost()} volume={topikRecipeVolume} mode="reading" />,
    )
    expect(readingWorked.container.querySelector('[data-evidence-anchor="chart:c1:a"]')).not.toBeNull()
    expect(readingWorked.container.querySelector('[data-evidence-mobile-chips]')?.textContent).toContain('개인의 발전 7%')
  })
})

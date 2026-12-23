// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost, type EbookUiControls } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

const here = dirname(fileURLToPath(import.meta.url))

afterEach(() => {
  cleanup()
})

const controls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel }) => (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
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
    sessionContext: { ebookId: 'kgiu-synth', chapterId: 'unit-synth', revisionId: 'rev-1' },
    t: (key) => key,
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

describe('Korean Grammar in Use volume kits (Beginner, Intermediate, Advanced)', () => {
  it('renders Beginner distinct opener, yellow lesson band, labels, tables, numbered diagram, given handwriting, missing-image alt, and single-render page-note', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    expect(vol).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '10',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'b-open-h',
              kind: 'section-heading',
              payload: { level: 1, badge: 'Unit 01', title: '연결 표현' },
            },
            {
              blockId: 'b-toc',
              kind: 'cue-table',
              appearance: 'contents',
              payload: {
                headers: ['No', 'Pattern'],
                headerHidden: true,
                rows: [{ lineId: 'r-toc-1', cells: ['01', 'A/V-아서'] }],
              },
            },
          ],
        },
        {
          pageId: 'p2',
          pageOrder: 2,
          pageLabel: '11',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'b-les-h',
              kind: 'section-heading',
              payload: {
                level: 2,
                badge: '01',
                title: 'A/V-아서',
                audioCue: { cueId: 'c1', trackKey: 'track-005', label: 'Track 05' },
              },
            },
            {
              blockId: 'b-lbl-gram',
              kind: 'section-heading',
              appearance: 'label-grammar',
              payload: { level: 3, title: 'Grammar Focus' },
            },
            {
              blockId: 'b-note-en',
              kind: 'page-note',
              appearance: 'prose',
              payload: { tone: 'info', marker: '•' },
            },
            {
              blockId: 'b-rule-tbl',
              kind: 'cue-table',
              appearance: 'rule',
              payload: {
                headers: ['Form', 'Meaning'],
                rows: [
                  {
                    lineId: 'r-rule-1',
                    cells: [
                      { text: '가다 → 가서', cellId: 'c-rule-1' },
                      { text: '', cellId: 'c-rule-2' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'b-more-h',
              kind: 'section-heading',
              appearance: 'label-more',
              frame: { frameId: 'f-note', kind: 'note' },
              payload: { level: 3, title: 'Check It Out!' },
            },
            {
              blockId: 'b-more-body',
              kind: 'page-note',
              appearance: 'prose',
              frame: { frameId: 'f-note', kind: 'note' },
              payload: { tone: 'info', body: '주의할 점이 있어요.' },
            },
            {
              blockId: 'b-cmp-h',
              kind: 'section-heading',
              appearance: 'label-compare',
              frame: { frameId: 'f-cmp', kind: 'compare' },
              payload: { level: 3, title: "What's the Difference?" },
            },
            {
              blockId: 'b-cmp-c1',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 1 },
              payload: { level: 3, title: 'Pattern A' },
            },
            {
              blockId: 'b-cmp-c2',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 2 },
              payload: { level: 3, title: 'Pattern B' },
            },
            {
              blockId: 'b-diag',
              kind: 'labeled-diagram',
              appearance: 'numbers',
              payload: {
                assetId: 'missing-diagram',
                alt: 'Synthetic street map diagram',
                hotspots: [{ itemId: 'h1', x: 25, y: 40, marker: '1', label: 'Library' }],
              },
            },
            {
              blockId: 'b-prac-h',
              kind: 'section-heading',
              appearance: 'label-practice',
              frame: { frameId: 'f-ex', kind: 'exercise' },
              payload: { level: 3, title: 'On Your Own' },
            },
            {
              blockId: 'b-fill',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-ex', kind: 'exercise' },
              payload: {
                prompt: '빈칸을 채우세요.',
                items: [
                  {
                    itemId: 'i-given',
                    segments: [
                      { kind: 'text', text: '도서관에 ' },
                      { kind: 'blank', blankId: 'bl-given', acceptedAnswers: ['가서'], given: true },
                      { kind: 'text', text: ' 책을 읽어요.' },
                    ],
                  },
                  {
                    itemId: 'i-real',
                    segments: [
                      { kind: 'text', text: '집에 ' },
                      { kind: 'blank', blankId: 'bl-real', acceptedAnswers: ['와서'] },
                      { kind: 'text', text: ' 쉬어요.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      translations: {
        'note:b-note-en': 'Used to connect sequential actions.',
        'note:b-more-body': 'There is a point to watch.',
        'cell:b-rule-tbl:c-rule-2': 'Go and then...',
      },
    })

    const { container, rerender } = render(
      <EbookChapterRenderer document={doc} host={host} volume={vol} mode="crafted" />,
    )

    expect(container.querySelector('[data-book="korean-grammar-in-use/beginner"]')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-opener-sheet')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-opener-card')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-lesson-band')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-more-pill')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-compare-tab')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-practice-ribbon')).not.toBeNull()
    expect(container.querySelector('.kgiu-beg-column-bar')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-table="rule"]')).not.toBeNull()
    expect(container.querySelector('.kgiu-disc-btn')).not.toBeNull()
    expect(container.querySelector('.eb-given-answer')?.textContent).toBe('가서')

    // Missing image placeholder preserves alt text
    expect(container.querySelector('[role="img"][aria-label="Synthetic street map diagram"]')).not.toBeNull()

    // Single-render check on page-note translation (never duplicated!)
    const moreText = container.querySelector('[data-block="b-more-body"]')?.textContent ?? ''
    expect(moreText.split('There is a point to watch.').length - 1).toBe(1)

    // D1: switching to VI replaces EN cleanly, never showing both
    rerender(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          translationLang: 'vi',
          translations: {
            'note:b-note-en': 'Dùng để nối hành động liên tiếp.',
            'note:b-more-body': 'Có một điểm cần lưu ý.',
            'cell:b-rule-tbl:c-rule-2': 'Đi rồi...',
          },
        })}
        volume={vol}
        mode="crafted"
      />,
    )
    expect(container.textContent).toContain('Dùng để nối hành động liên tiếp.')
    expect(container.textContent).not.toContain('Used to connect sequential actions.')

    // D1: showTranslation=false hides sub-translation on sourced note, keeps empty-source note & empty-text cell
    rerender(
      <EbookChapterRenderer
        document={doc}
        host={{ ...host, showTranslation: false }}
        volume={vol}
        mode="crafted"
      />,
    )
    expect(container.textContent).not.toContain('There is a point to watch.')
    expect(container.textContent).toContain('Used to connect sequential actions.')
    expect(container.textContent).toContain('Go and then...')
  })

  it('renders Intermediate plum opener, mauve lesson band, brush labels, interactive SpeakingDrill swap, and chapter-test wrapper', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
    expect(vol).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/intermediate',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '100',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'i-open',
              kind: 'section-heading',
              payload: { level: 1, badge: '10장', title: '피동 표현' },
            },
          ],
        },
        {
          pageId: 'p2',
          pageOrder: 2,
          pageLabel: '101',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'i-les',
              kind: 'section-heading',
              payload: { level: 2, badge: '01', title: 'V-이/히/리/기-' },
            },
            {
              blockId: 'i-lbl-g',
              kind: 'section-heading',
              appearance: 'label-grammar',
              payload: { level: 3, title: '문법 설명' },
            },
            {
              blockId: 'i-lbl-p',
              kind: 'section-heading',
              appearance: 'label-practice',
              frame: { frameId: 'f-i-ex', kind: 'exercise' },
              payload: { level: 3, title: '연습해 보세요' },
            },
            {
              blockId: 'i-drill',
              kind: 'speaking-drill',
              frame: { frameId: 'f-i-ex', kind: 'exercise' },
              payload: {
                modelLines: [
                  { lineId: 'ml-1', speaker: '가', text: '==a:창문==이 ==b:열렸어요==.' },
                ],
                cuePairs: [
                  {
                    itemId: 'cp-1',
                    chips: ['문', '닫히다'],
                    sampleLines: [{ speaker: '가', text: '문이 닫혔어요.' }],
                  },
                  {
                    itemId: 'cp-2',
                    chips: ['음악이 들리다'],
                    sampleAnswer: '음악이 들렸어요.',
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p3',
          pageOrder: 3,
          pageLabel: '102',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'i-chk',
              kind: 'section-heading',
              appearance: 'label-check',
              payload: { level: 3, title: '확인해 보세요' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={vol} mode="crafted" />,
    )

    expect(container.querySelector('[data-book="korean-grammar-in-use/intermediate"]')).not.toBeNull()
    expect(container.querySelector('.kgiu-int-opener-sheet')).not.toBeNull()
    expect(container.querySelector('.kgiu-int-lesson-band')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-brush="plum-brush"]')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-brush="olive-brush"]')).not.toBeNull()
    expect(container.querySelector('.kgiu-int-test-outer')).not.toBeNull()
    expect(container.querySelector('.kgiu-int-check-tab')).not.toBeNull()

    // SpeakingDrill interactive row swap & reset
    const drillButtons = container.querySelectorAll('.kgiu-drill-row')
    expect(drillButtons.length).toBe(2)
    expect(container.querySelector('.kgiu-drill-model')?.textContent).toContain('창문이 열렸어요.')

    fireEvent.click(drillButtons[0]!)
    expect(drillButtons[0]!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[data-drill-active-sample="true"]')?.textContent).toContain('문이 닫혔어요.')

    fireEvent.click(drillButtons[1]!)
    expect(container.querySelector('[data-drill-active-sample="true"]')?.textContent).toContain('음악이 들렸어요.')

    // Clicking active row again restores model dialogue
    fireEvent.click(drillButtons[1]!)
    expect(drillButtons[1]!.getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('.kgiu-drill-model')?.textContent).toContain('창문이 열렸어요.')
  })

  it('renders Advanced indigo opener, periwinkle lesson band, sky-blue translation-box pill, tip pill, and Ch.22 sub-numbered badge', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(vol).not.toBeNull()

    const advCss = readFileSync(
      join(here, '..', 'src', 'volumes', 'korean-grammar-in-use', 'advanced', 'styles', 'palette.css'),
      'utf8',
    )
    expect(advCss).toContain("content: '도입 대화문 번역'")

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '20',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'a-open',
              kind: 'section-heading',
              payload: { level: 1, badge: '2장', title: '추측 표현' },
            },
          ],
        },
        {
          pageId: 'p2',
          pageOrder: 2,
          pageLabel: '21',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'a-les',
              kind: 'section-heading',
              payload: { level: 2, badge: '01', title: 'V-(으)ㄹ 법하다' },
            },
            {
              blockId: 'a-sub',
              kind: 'section-heading',
              payload: { level: 3, badge: '1', title: '높임 표현의 활용' },
            },
            {
              blockId: 'a-dlg',
              kind: 'dialogue',
              appearance: 'translation-box',
              payload: {
                speakers: [{ speakerId: 's1', name: '민수' }],
                lines: [
                  { lineId: 'ad-1', speakerId: 's1', text: '비가 올 **법하네요**.' },
                ],
              },
            },
            {
              blockId: 'a-tip',
              kind: 'page-note',
              payload: { tone: 'tip', title: 'Tip', body: '격식 있는 자리에서 자주 씁니다.' },
            },
          ],
        },
        {
          pageId: 'p3',
          pageOrder: 3,
          pageLabel: '22',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'a-chk',
              kind: 'section-heading',
              appearance: 'label-check',
              payload: { level: 3, title: '실력 다지기' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translations: { 'line:ad-1': 'It looks likely to rain.' } })}
        volume={vol}
        mode="crafted"
      />,
    )

    expect(container.querySelector('[data-book="korean-grammar-in-use/advanced"]')).not.toBeNull()
    expect(container.querySelector('.kgiu-adv-opener-sheet')).not.toBeNull()
    expect(container.querySelector('.kgiu-adv-lesson-band')).not.toBeNull()
    expect(container.querySelector('.kgiu-adv-sub-badge')?.textContent).toBe('1')
    expect(container.querySelector('[data-dialogue-translation-box]')).not.toBeNull()
    expect(container.querySelector('.kgiu-adv-tip-pill')?.textContent).toBe('Tip')
    expect(container.querySelector('.kgiu-adv-test-header')).not.toBeNull()
    expect(container.querySelector('[data-kgiu-brush="violet-brush"]')).not.toBeNull()
  })

  it('enforces UI-3 rules: per-exercise translation toggle, paired Tip inside SpeakingDrill, media alt without dialogue fallback, verbatim sourceLabel, and EN/VI heading suppression', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(advVol).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p-even',
          pageOrder: 1,
          pageLabel: '30',
          side: 'left',
          pageKind: 'chapter-test',
          blocks: [
            {
              blockId: 'h-sec',
              kind: 'section-heading',
              appearance: 'label-practice',
              payload: { level: 3, title: '연습해 볼까요?' },
            },
            {
              blockId: 'drill-tip',
              kind: 'speaking-drill',
              payload: {
                modelLabel: '1',
                modelAssetId: 'synth-scene',
                modelLines: [{ lineId: 'ml-a', speaker: '가', text: '첫 번째 대사입니다.' }],
                cuePairs: [{ itemId: 'cp-a', chips: ['표현 A', '표현 B'] }],
              },
            },
            {
              blockId: 'tip-after',
              kind: 'glossary-box',
              payload: {
                title: 'Tip',
                entries: [{ vocabId: 'v-tip-1', term: '단어' }],
              },
            },
            {
              blockId: 'ex-ch',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '알맞은 것을 고르십시오.',
                items: [
                  {
                    itemId: 'q-6',
                    sourceLabel: '6',
                    prompt: '문장을 고르세요.',
                    options: [
                      { optionId: 'o1', label: '① 짧은 보기' },
                      { optionId: 'o2', label: '② 짧은 선택' },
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

    const host = makeHost({
      translationLang: 'en',
      showTranslation: true,
      resolveMediaMeta: (id) => (id === 'synth-scene' ? { width: 960, height: 720, alt: 'Synthetic scene alt' } : undefined),
      translations: {
        'block:h-sec': "Let's practice",
        'vocab:v-tip-1': 'word meaning',
        'prompt:ex-ch': 'Choose the correct answer.',
      },
    })

    const { container, rerender } = render(
      <EbookChapterRenderer document={doc} host={host} volume={advVol} mode="crafted" />,
    )

    // #3: synthetic EN hidden under section label in EN mode
    expect(container.textContent).not.toContain("Let's practice")
    // #8 & #9: modelLabel shown, Tip paired inside SpeakingDrill (not rendered twice), alt from resolveMediaMeta (not dialogue line!)
    expect(container.querySelector('[data-kgiu-drill-num]')?.textContent).toBe('1')
    expect(container.querySelectorAll('[data-kgiu-tip-bubble]').length).toBe(1)
    expect(container.querySelector('[data-kgiu-speaking-drill="drill-tip"] [data-kgiu-tip-bubble]')).not.toBeNull()
    expect(container.querySelector('[data-media-slot="synth-scene"]')?.textContent).toContain('Synthetic scene alt')
    expect(container.querySelector('[data-media-slot="synth-scene"]')?.textContent).not.toContain('첫 번째 대사입니다.')
    // #4: exercise translation hidden by default, toggle reveals it
    expect(container.textContent).not.toContain('Choose the correct answer.')
    const toggleBtn = container.querySelector('[data-kgiu-tr-toggle="ex-ch"]') as HTMLButtonElement
    expect(toggleBtn).not.toBeNull()
    fireEvent.click(toggleBtn)
    expect(container.textContent).toContain('Choose the correct answer.')
    // #5 & #7: verbatim sourceLabel '6' without parens + 2-col short MCQ
    expect(container.querySelector('.kgiu-item-num')?.textContent).toBe('6')
    expect(container.querySelector('[data-choice-layout="kgiu-2col"]')).not.toBeNull()
    // #10: even footer has italic "in Use"
    expect(container.querySelector('.kgiu-footer-in-use')?.textContent).toBe('in Use')

    // #3: VI mode shows section label translation
    rerender(
      <EbookChapterRenderer
        document={doc}
        host={{ ...host, translationLang: 'vi', translations: { ...host.translations, 'block:h-sec': 'Hãy luyện tập' } }}
        volume={advVol}
        mode="crafted"
      />,
    )
    expect(container.textContent).toContain('Hãy luyện tập')
  })

  it('K25 example-first places leading 보기 before shared material and splits remaining questions only by declared columns (K51)', async () => {
    const vol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    expect(vol).not.toBeNull()

    const makeDoc = (appearance?: string, columns?: 2 | 3): EbookChapterDocument => ({
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k25',
          pageOrder: 1,
          pageLabel: '30',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'mat-room',
              kind: 'illustration',
              payload: { assetId: 'synth-room', alt: 'Synthetic room layout' },
            },
            {
              blockId: 'fill-k25',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance,
              payload: {
                prompt: 'Look at the synthetic room.',
                columns,
                materialBlockIds: ['mat-room'],
                items: [
                  {
                    itemId: 'q0',
                    sourceLabel: '보기',
                    segments: [
                      { kind: 'text', text: '책상이 창문 ' },
                      { kind: 'blank', blankId: 'b0', acceptedAnswers: ['앞'], given: true },
                      { kind: 'text', text: '에 있어요.' },
                    ],
                  },
                  {
                    itemId: 'q1',
                    sourceLabel: '(1)',
                    segments: [
                      { kind: 'text', text: '의자가 침대 ' },
                      { kind: 'blank', blankId: 'b1', acceptedAnswers: ['옆'] },
                      { kind: 'text', text: '에 있어요.' },
                    ],
                  },
                  {
                    itemId: 'q2',
                    sourceLabel: '(2)',
                    segments: [
                      { kind: 'text', text: '가방이 탁자 ' },
                      { kind: 'blank', blankId: 'b2', acceptedAnswers: ['위'] },
                      { kind: 'text', text: '에 있어요.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    })

    const { container, rerender } = render(
      <EbookChapterRenderer document={makeDoc('example-first', 2)} host={makeHost()} volume={vol} mode="crafted" />,
    )
    const bogiEl = container.querySelector('[data-bogi-item="true"]')
    const matEl = container.querySelector('[data-media-slot="synth-room"]')
    const gridEl = container.querySelector('[data-fill-grid="columns-2"]')
    expect(bogiEl).not.toBeNull()
    expect(matEl).not.toBeNull()
    expect(gridEl).not.toBeNull()
    // 보기 precedes material, material precedes 2-col question grid
    expect(bogiEl!.compareDocumentPosition(matEl!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(matEl!.compareDocumentPosition(gridEl!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // K51: without declared columns the questions stay in one column
    rerender(<EbookChapterRenderer document={makeDoc('example-first')} host={makeHost()} volume={vol} mode="crafted" />)
    expect(container.querySelector('[data-fill-grid]')).toBeNull()
    expect(container.querySelectorAll('[data-numbered-row]')).toHaveLength(2)

    // Without example-first: material precedes 보기 (SC p.36 order)
    rerender(<EbookChapterRenderer document={makeDoc(undefined)} host={makeHost()} volume={vol} mode="crafted" />)
    const bogiDefault = container.querySelector('[data-bogi-item="true"]')
    const matDefault = container.querySelector('[data-media-slot="synth-room"]')
    expect(matDefault!.compareDocumentPosition(bogiDefault!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

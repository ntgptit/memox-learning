import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-kgiu-10', chapterId: 'ch-10', revisionId: 'rev-10' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button', dataAction }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-action={dataAction}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-label={ariaLabel}
          placeholder={placeholder}
        />
      ),
      Textarea: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-label={ariaLabel}
          placeholder={placeholder}
        />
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

describe('UI-10 Phase 1: missing printed text blockers (UO2-1..3) and K41-K48 contracts', () => {
  it('UO2-1 / K41: only hides exercise prompt when continuedPrompt=true, never from frame.continued alone', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k41',
          pageOrder: 1,
          pageLabel: '75',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'ex-vis',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-1', kind: 'exercise', continued: true },
              payload: {
                prompt: '보기와 같이 쓰세요.',
                items: [{ itemId: 'i1', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['가요'] }] }],
              },
            },
            {
              blockId: 'ex-hid',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              frame: { frameId: 'f-1', kind: 'exercise', continued: true },
              payload: {
                continuedPrompt: true,
                prompt: '반복되는 지시문입니다.',
                items: [{ itemId: 'i2', segments: [{ kind: 'blank', blankId: 'b2', acceptedAnswers: ['와요'] }] }],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={begVol} mode="crafted" />)

    expect(container.querySelector('[data-block="ex-vis"] [data-continued-prompt="hidden"]')).toBeNull()
    expect(container.querySelector('[data-block="ex-vis"] .kgiu-ex-prompt')?.textContent).toBe('보기와 같이 쓰세요.')
    expect(container.querySelector('[data-block="ex-hid"] [data-continued-prompt="hidden"]')).not.toBeNull()
  })

  it('UO2-2: NoteCallout renders payload.title visibly in prose, reference, and erratum variants', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-uo2-2',
          pageOrder: 1,
          pageLabel: '95',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'n-prose',
              kind: 'page-note',
              appearance: 'prose',
              payload: { tone: 'info', marker: '①', title: '자음 뒤에서', body: '받침이 있을 때 씁니다.' },
            },
            {
              blockId: 'n-ref',
              kind: 'page-note',
              appearance: 'reference',
              payload: { tone: 'info', title: '참고 항목', body: '제3과를 보세요.' },
            },
            {
              blockId: 'n-err',
              kind: 'page-note',
              appearance: 'erratum',
              payload: { tone: 'warning', title: '주의할 점', body: '잘못된 표현에 주의하세요.' },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={begVol} mode="crafted" />)
    expect(container.querySelector('[data-block="n-prose"] [data-note-title]')?.textContent).toContain('자음 뒤에서')
    expect(container.querySelector('[data-block="n-ref"] [data-note-title]')?.textContent).toContain('참고 항목')
    expect(container.querySelector('[data-block="n-err"] [data-note-title]')?.textContent).toContain('주의할 점')
  })

  it('UO2-3: contents cue-table renders printed English for empty-source cells in both en and vi modes', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-uo2-3',
          pageOrder: 1,
          pageLabel: '25',
          pageKind: 'intro',
          blocks: [
            {
              blockId: 'toc-1',
              kind: 'cue-table',
              appearance: 'contents',
              payload: {
                headers: ['No.', 'Topic'],
                headerHidden: true,
                rows: [
                  {
                    lineId: 'r-1',
                    cells: [
                      { text: '01' },
                      { cellId: 'c1', text: '한글' },
                    ],
                  },
                  {
                    lineId: 'r-3',
                    cells: [
                      { text: '03' },
                      { cellId: 'c3', text: '' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const enTranslations = {
      'cell:toc-1:c1': 'Hangeul',
      'cell:toc-1:c3': 'Numbers',
    }
    const viTranslations = {
      'cell:toc-1:c1': 'Chữ Hàn',
      'cell:toc-1:c3': 'Số đếm',
    }

    const enView = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translationLang: 'en', translations: enTranslations, sourceTranslations: { en: enTranslations } })}
        volume={begVol}
        mode="crafted"
      />,
    )
    const enCell = enView.container.querySelector('[data-cell-source-empty="true"]')
    expect(enCell).not.toBeNull()
    expect(enCell?.textContent).toBe('Numbers')
    enView.unmount()

    const viView = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translationLang: 'vi', translations: viTranslations, sourceTranslations: { en: enTranslations } })}
        volume={begVol}
        mode="crafted"
      />,
    )
    const viEmptyNodes = [...viView.container.querySelectorAll('[data-cell-source-empty="true"]')]
    expect(viEmptyNodes.map((n) => `${n.getAttribute('lang')}:${n.textContent}`)).toEqual(['en:Numbers', 'vi:Số đếm'])
  })

  it('K42, K43, K44, K46, K47, K48 and sentence cue-table parse and emit expected DOM contracts', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p-k42-48',
          pageOrder: 1,
          pageLabel: '14',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-beside',
              kind: 'example-box',
              payload: {
                columns: 3,
                translationPlacement: 'beside',
                widthPercent: 60,
                lines: [
                  { lineId: 'el-1', text: '학교에 갑니다. (○)' },
                  { lineId: 'el-2', text: '학교를 갑니다. (×)', bullet: false },
                  { lineId: 'el-3', text: '집에 갑니다. (×)' },
                ],
              },
            },
            {
              blockId: 'note-beside',
              kind: 'page-note',
              appearance: 'prose',
              payload: {
                tone: 'info',
                translationPlacement: 'beside',
                body: '설명 문장입니다.',
              },
            },
            {
              blockId: 'tbl-sentence',
              kind: 'cue-table',
              appearance: 'sentence',
              payload: {
                headers: ['S', 'O', 'V'],
                headerHidden: true,
                widthPercent: 75,
                rows: [
                  { lineId: 'sr-1', cells: [{ text: '저는' }, { text: '사과를' }, { text: '먹어요.' }] },
                  { lineId: 'sr-2', cells: [{ text: 'subject' }, { text: 'object' }, { text: 'verb' }] },
                ],
              },
            },
            {
              blockId: 'tbl-toc2',
              kind: 'cue-table',
              appearance: 'contents-2',
              payload: {
                headers: ['No.', 'Item'],
                headerHidden: true,
                rows: [
                  { lineId: 'tc-1', cells: [{ text: '01' }, { text: '가' }] },
                  { lineId: 'tc-2', cells: [{ text: '02' }, { text: '나' }] },
                  { lineId: 'tc-3', cells: [{ text: '03' }, { text: '다' }] },
                  { lineId: 'tc-4', cells: [{ text: '04' }, { text: '라' }] },
                ],
              },
            },
            {
              blockId: 'dlg-nl',
              kind: 'dialogue',
              payload: {
                speakers: [{ speakerId: 'sp-a', name: '가' }],
                lines: [{ lineId: 'dl-1', speakerId: 'sp-a', text: '첫째 줄\n둘째 줄' }],
              },
            },
            {
              blockId: 'fill-k44',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'fk-1',
                    segments: [
                      { kind: 'text', text: '오늘 ' },
                      { kind: 'blank', blankId: 'bk-1', label: '(1)', labelPlacement: 'sentence', acceptedAnswers: ['가요'] },
                      { kind: 'text', text: '. 내일 ' },
                      { kind: 'blank', blankId: 'bk-2', label: '(2)', labelPlacement: 'blank', acceptedAnswers: ['와요'] },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          translations: {
            'line:el-1': 'Go to school.',
            'note:note-beside': 'Explanation sentence.',
          },
        })}
        volume={begVol}
        mode="crafted"
      />,
    )

    // K42, K43 & K49 attributes
    const exBox = container.querySelector('[data-block="ex-beside"]') as HTMLElement
    expect(exBox.dataset.columns).toBe('3')
    expect(exBox.querySelector('[data-example-cluster="true"]')).not.toBeNull()
    expect(exBox.dataset.translationPlacement).toBe('beside')
    expect(exBox.dataset.widthPercent).toBe('60')
    expect(exBox.style.getPropertyValue('--eb-width-pct')).toBe('60%')

    // K53: explicit bullet: false suppresses bullet; (x) without bullet: false keeps default bullet
    const exLines = [...exBox.querySelectorAll('.eb-example-line')]
    expect(exLines[0]?.getAttribute('data-line-bullet')).toBeNull()
    expect(exLines[1]?.getAttribute('data-line-bullet')).toBe('none')
    expect(exLines[2]?.getAttribute('data-line-bullet')).toBeNull()

    // K42 note-body-stack
    expect(container.querySelector('[data-block="note-beside"] [data-note-body-stack]')).not.toBeNull()

    // sentence cue-table
    const sentenceTbl = container.querySelector('[data-block="tbl-sentence"]') as HTMLElement
    expect(sentenceTbl.dataset.widthPercent).toBe('75')
    expect(sentenceTbl.querySelector('[data-kgiu-table="sentence"]')).not.toBeNull()

    // K47 contents-2 two-column split (column-major: 01, 02 left; 03, 04 right)
    const toc2 = container.querySelector('[data-block="tbl-toc2"] [data-kgiu-contents-cols="2"]')
    expect(toc2).not.toBeNull()
    const tocTables = toc2?.querySelectorAll('table')
    expect(tocTables?.length).toBe(2)
    expect(tocTables?.[0]?.textContent).toContain('01')
    expect(tocTables?.[0]?.textContent).toContain('02')
    expect(tocTables?.[1]?.textContent).toContain('03')
    expect(tocTables?.[1]?.textContent).toContain('04')

    // K46 newline preservation class on dialogue line
    expect(container.querySelector('[data-block="dlg-nl"] p.whitespace-pre-line')).not.toBeNull()

    // K44 labelPlacement="sentence" places (1) before "오늘 ", while labelPlacement="blank" keeps (2) at the blank
    const fillText = container.querySelector('[data-block="fill-k44"] .eb-f-text')
    expect(fillText?.querySelector('[data-segment-label="sentence"]')?.textContent).toBe('(1)')
    expect(fillText?.textContent?.indexOf('(1)')).toBeLessThan(fillText?.textContent?.indexOf('오늘') ?? -1)
    expect(fillText?.textContent?.indexOf('내일')).toBeLessThan(fillText?.textContent?.indexOf('(2)') ?? -1)
  })
})

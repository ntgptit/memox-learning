import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  type EbookRuntimeHost,
  type EbookUiControls,
} from '../src/core/renderer/index.ts'
import {
  ARTIFACT_CARD_VARIANTS,
  ebookChapterDocumentSchema,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { HANGEUL_JAMO_LIST, HANGEUL_STROKE_DIAGRAMS } from '../src/series/korean-general/model/hangeul-strokes.ts'
import { HangeulStrokeDiagram } from '../src/series/korean-general/ui/hangeul-stroke-diagram.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const testControls: EbookUiControls = {
  Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
    <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  ),
  Input: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
    />
  ),
  Textarea: ({ value, onChange, placeholder, disabled, ariaLabel }) => (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
    />
  ),
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-00', revisionId: 'rev-1' },
    t: (key) => key,
    controls: testControls,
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
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

const ALL_40_JAMO = [
  'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ',
  'ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ',
  'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
  'ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ',
] as const

describe('Book 1 Ebook UI Polish v1', () => {
  it('defines valid SVG stroke-order entries for all 40 standard Hangeul jamo and falls back cleanly for unknown glyphs', () => {
    expect(HANGEUL_JAMO_LIST).toHaveLength(40)
    for (const jamo of ALL_40_JAMO) {
      const spec = HANGEUL_STROKE_DIAGRAMS[jamo]
      expect(spec, `missing stroke spec for ${jamo}`).toBeDefined()
      expect(spec!.strokes.length).toBeGreaterThan(0)
      for (const stroke of spec!.strokes) {
        expect(stroke.d.trim().length).toBeGreaterThan(0)
        expect(stroke.labelX).toBeGreaterThan(0)
        expect(stroke.labelX).toBeLessThan(64)
        expect(stroke.labelY).toBeGreaterThan(0)
        expect(stroke.labelY).toBeLessThan(64)
      }
    }

    const { container } = render(
      <div>
        {ALL_40_JAMO.map((jamo) => (
          <HangeulStrokeDiagram key={jamo} glyph={jamo} />
        ))}
        <HangeulStrokeDiagram glyph="ㆍ" />
      </div>,
    )

    for (const jamo of ALL_40_JAMO) {
      const diagram = container.querySelector(`[data-stroke-diagram="${jamo}"]`)
      expect(diagram).not.toBeNull()
      const svg = diagram?.querySelector('svg')
      expect(svg?.getAttribute('viewBox')).toBe('0 0 64 64')
      expect(svg?.querySelector('marker')?.getAttribute('id')).toBeTruthy()
      const expectedCount = HANGEUL_STROKE_DIAGRAMS[jamo]!.strokes.length
      expect(svg?.querySelectorAll('text')).toHaveLength(expectedCount)
    }
    expect(container.querySelector('[data-stroke-diagram="ㆍ"]')).toBeNull()
  })

  it('renders SeriesHangeulStrokeTable with SVG stroke diagrams, text stroke pills, and a faded trace guide in the first practice cell', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-1')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-u00',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'alphabet-page',
          blocks: [
            {
              blockId: 'b-hg-1',
              kind: 'hangeul-stroke-table',
              payload: {
                caption: 'Basic Vowels',
                rows: [
                  { rowId: 'r-a', glyph: 'ㅏ', name: '아', romanization: 'a', strokes: ['↓', '→'], practiceCount: 3 },
                  { rowId: 'r-old', glyph: 'ㆍ', name: '아래아', romanization: 'araea', strokes: ['•'], practiceCount: 1 },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />,
    )

    const table = container.querySelector('[data-hangeul-table="b-hg-1"]')!
    expect(table).not.toBeNull()

    expect(table.querySelector('[data-stroke-diagram="ㅏ"] svg')).not.toBeNull()
    expect(table.querySelector('[data-stroke-diagram="ㆍ"]')).toBeNull()
    expect(table.textContent).toContain('1. ↓')
    expect(table.textContent).toContain('2. →')
    expect(table.textContent).toContain('1. •')

    const rows = table.querySelectorAll('tbody tr')
    expect(rows).toHaveLength(2)

    const mainGlyphCell = rows[0]!.querySelector('td')!
    expect(mainGlyphCell.querySelector('[data-trace="true"]')).toBeNull()
    const mainGlyphSpan = mainGlyphCell.querySelector('span.relative.z-10')!
    expect(mainGlyphSpan.textContent).toBe('ㅏ')
    expect(mainGlyphSpan.getAttribute('aria-hidden')).toBeNull()

    const practiceCol = rows[0]!.querySelectorAll('td')[2]!
    const traceCells = practiceCol.querySelectorAll('[data-trace="true"]')
    expect(traceCells).toHaveLength(1)
    const traceGlyphSpan = traceCells[0]!.querySelector('span[aria-hidden="true"]')!
    expect(traceGlyphSpan.textContent).toBe('ㅏ')
    expect(traceGlyphSpan.className).toContain('opacity-30')
  })

  it('includes archaic-jamo-capable Hangul fallbacks in korean-general series.css', () => {
    const css = readFileSync(join(pkgRoot, 'src/series/korean-general/styles/series.css'), 'utf8')
    expect(css).toContain('"Noto Sans KR"')
    expect(css).toContain('"Apple SD Gothic Neo"')
    expect(css).toContain('"Malgun Gothic"')
    expect(css).toContain('"NanumGothic"')
    expect(css).toContain('"Batang"')
  })

  it('renders __underline__ and **bold** inline emphasis inside speaking-drill modelLines and sampleLines', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-spk',
          pageOrder: 1,
          pageLabel: '54',
          pageKind: 'speaking-page',
          blocks: [
            {
              blockId: 'b-spk-emph',
              kind: 'speaking-drill',
              payload: {
                modelLines: [
                  { lineId: 'ml-1', speaker: '가', text: '여기가 __도서관__이에요?' },
                  { lineId: 'ml-2', speaker: '나', text: '네, **도서관**이에요.' },
                ],
                cuePairs: [
                  {
                    itemId: 'cp-1',
                    chips: ['식당'],
                    sampleLines: [{ speaker: '나', text: '네, __식당__이고 **학생 식당**이에요.' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} />)
    const block = container.querySelector('[data-block="b-spk-emph"]')!

    const underlined = Array.from(block.querySelectorAll('u.eb-text-underline')).map((el) => el.textContent)
    expect(underlined).toEqual(['도서관'])

    const bolded = Array.from(block.querySelectorAll('strong.eb-text-bold')).map((el) => el.textContent)
    expect(bolded).toEqual(['도서관'])

    fireEvent.click(screen.getByRole('button', { name: 'ebook.drill.showSample' }))
    const samplePanel = block.querySelector('[data-drill-sample="cp-1"]')!
    expect(samplePanel.querySelector('u.eb-text-underline')?.textContent).toBe('식당')
    expect(samplePanel.querySelector('strong.eb-text-bold')?.textContent).toBe('학생 식당')
  })

  it('preserves multi-line breaks via whitespace-pre-line in reading-passage paragraphs and translations', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-read',
          pageOrder: 1,
          pageLabel: '62',
          pageKind: 'reading-page',
          blocks: [
            {
              blockId: 'b-poem',
              kind: 'reading-passage',
              payload: {
                title: '편지',
                paragraphs: [
                  { lineId: 'rp-1', text: '민수 씨에게\n안녕하세요?\n잘 지내요?' },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      translations: { 'line:rp-1': 'Dear Minsu,\nHello?\nHow are you?' },
    })
    const { container } = render(<EbookChapterRenderer document={doc} host={host} />)
    const paragraphs = container.querySelectorAll('[data-block="b-poem"] p')
    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[0]!.className).toContain('whitespace-pre-line')
    expect(paragraphs[0]!.textContent).toBe('민수 씨에게\n안녕하세요?\n잘 지내요?')
    expect(paragraphs[1]!.className).toContain('whitespace-pre-line')
  })

  it('exposes memo and letter in ARTIFACT_CARD_VARIANTS and renders both variants cleanly with zero schema break', () => {
    expect(ARTIFACT_CARD_VARIANTS).toContain('memo')
    expect(ARTIFACT_CARD_VARIANTS).toContain('letter')

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      pages: [
        {
          pageId: 'p-art',
          pageOrder: 1,
          pageLabel: '74',
          pageKind: 'reading-page',
          blocks: [
            {
              blockId: 'b-memo',
              kind: 'artifact-card',
              payload: {
                variant: 'memo',
                title: '메모',
                fields: [{ fieldId: 'mf-1', label: '시간', value: '오후 3시' }],
                lines: [{ lineId: 'ml-a', text: '도서관 앞에서 **만나요**.\n늦지 마세요.' }],
              },
            },
            {
              blockId: 'b-letter',
              kind: 'artifact-card',
              payload: {
                variant: 'letter',
                title: '서울에서 보낸 편지',
                fields: [
                  { fieldId: 'lf-1', label: '받는 사람', value: '지민' },
                  { fieldId: 'lf-2', label: '보내는 사람', value: '민수' },
                ],
                lines: [{ lineId: 'll-a', text: '지민 씨, __안녕__하세요?\n서울 날씨가 참 좋아요.' }],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    const host = makeHost({
      translations: {
        'line:ml-a': 'Let us meet in front of the library.',
        'line:ll-a': 'Hello Jimin, the weather in Seoul is lovely.',
      },
    })
    const { container } = render(<EbookChapterRenderer document={doc} host={host} />)

    const memoCard = container.querySelector('[data-artifact-variant="memo"]')!
    expect(memoCard).not.toBeNull()
    expect(memoCard.className).toContain('eb-artifact-memo')
    expect(memoCard.querySelector('.eb-artifact-memo-bar')).not.toBeNull()
    expect(memoCard.textContent).toContain('메모')
    expect(memoCard.textContent).toContain('오후 3시')
    expect(memoCard.querySelector('strong.eb-text-bold')?.textContent).toBe('만나요')
    expect(memoCard.textContent).toContain('Let us meet in front of the library.')

    const letterCard = container.querySelector('[data-artifact-variant="letter"]')!
    expect(letterCard).not.toBeNull()
    expect(letterCard.className).toContain('eb-artifact-letter')
    expect(letterCard.textContent).toContain('서울에서 보낸 편지')
    expect(letterCard.textContent).toContain('지민')
    expect(letterCard.textContent).toContain('민수')
    expect(letterCard.querySelector('u.eb-text-underline')?.textContent).toBe('안녕')
    expect(letterCard.querySelector('p.leading-loose')?.className).toContain('whitespace-pre-line')
    expect(letterCard.textContent).toContain('Hello Jimin, the weather in Seoul is lovely.')
  })
})

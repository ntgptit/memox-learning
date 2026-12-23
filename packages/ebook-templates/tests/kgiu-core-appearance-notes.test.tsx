import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInlineEmphasis } from '../src/core/primitives/index.ts'
import { defineEbookKit, EbookChapterRenderer, fallbackReadingKit, type EbookRuntimeHost, type EbookVolumeDefinition } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const here = dirname(fileURLToPath(import.meta.url))

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-k', chapterId: 'ch-k', revisionId: 'rev-k' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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

describe('C1, C13, D1, D2, D5, D11: appearance, page-note marker/level, translation dedupe/lang, translation-box', () => {
  it('validates blockBase.appearance and page-note marker/level bounds', () => {
    const valid: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '10',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h1',
              kind: 'section-heading',
              appearance: 'ribbon-pill',
              payload: { title: '문법 연습', level: 2 },
            },
            {
              blockId: 'n1',
              kind: 'page-note',
              appearance: 'prose',
              payload: { tone: 'info', marker: '1-1.', level: 2, body: '설명 문장입니다.' },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(valid).success).toBe(true)

    const tooLongMarker = structuredClone(valid)
    ;(tooLongMarker.pages[0]!.blocks[1] as { payload: Record<string, unknown> }).payload.marker = '12345'
    expect(ebookChapterDocumentSchema.safeParse(tooLongMarker).success).toBe(false)

    const badLevel = structuredClone(valid)
    ;(badLevel.pages[0]!.blocks[1] as { payload: Record<string, unknown> }).payload.level = 4
    expect(ebookChapterDocumentSchema.safeParse(badLevel).success).toBe(false)

    const emptyAppearance = structuredClone(valid)
    ;(emptyAppearance.pages[0]!.blocks[0] as Record<string, unknown>).appearance = '   '
    expect(ebookChapterDocumentSchema.safeParse(emptyAppearance).success).toBe(false)
  })

  it('omits default Example label on example-box when appearance is set without label, and falls back cleanly on unknown appearance', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '11',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'ex-plain',
              kind: 'example-box',
              payload: { lines: [{ lineId: 'l1', text: '기본 예문' }] },
            },
            {
              blockId: 'ex-prose',
              kind: 'example-box',
              appearance: 'prose',
              payload: { lines: [{ lineId: 'l2', text: '예문 하나' }] },
            },
            {
              blockId: 'ex-labeled',
              kind: 'example-box',
              appearance: 'formula',
              payload: { label: '공식', lines: [{ lineId: 'l3', text: '동사 + 아요' }] },
            },
            {
              blockId: 'ex-unknown',
              kind: 'example-box',
              appearance: 'future-style-xyz',
              payload: { lines: [{ lineId: 'l4', text: '미지 스타일' }] },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />)
    expect(container.querySelector('[data-block="ex-plain"]')?.textContent).toContain('ebook.example.defaultLabel')
    expect(container.querySelector('[data-block="ex-prose"]')?.textContent).not.toContain('ebook.example.defaultLabel')
    expect(container.querySelector('[data-block="ex-prose"]')?.getAttribute('data-appearance')).toBe('prose')
    expect(container.querySelector('[data-block="ex-labeled"]')?.textContent).toContain('공식')
    expect(container.querySelector('[data-block="ex-unknown"]')?.textContent).toContain('미지 스타일')
    expect(container.querySelector('[data-block="ex-unknown"]')?.getAttribute('data-appearance')).toBe('future-style-xyz')
  })

  it('passes appearance to all 7 kit entry points and marker/level to NoteCallout', () => {
    const received: Record<string, unknown> = {}
    const spyKit = defineEbookKit({
      coreKit: {
        ...fallbackReadingKit.coreKit,
        SectionHeading: (props) => {
          received.SectionHeading = props.appearance
          return fallbackReadingKit.coreKit.SectionHeading(props)
        },
        NoteCallout: (props) => {
          received.NoteCallout = { appearance: props.appearance, marker: props.marker, level: props.level }
          return fallbackReadingKit.coreKit.NoteCallout(props)
        },
        ExampleFrame: (props) => {
          received.ExampleFrame = props.appearance
          return fallbackReadingKit.coreKit.ExampleFrame(props)
        },
        DialogueItem: (props) => {
          received.DialogueItem = props.appearance
          return fallbackReadingKit.coreKit.DialogueItem(props)
        },
      },
      optionalCapabilities: {
        CueTable: (props) => {
          received.CueTable = props.appearance
          return <div data-spy-cue-table={props.appearance} />
        },
        IllustrationGallery: (props) => {
          received.IllustrationGallery = props.appearance
          return <div data-spy-gallery={props.appearance} />
        },
        LabeledDiagramOverlay: (props) => {
          received.LabeledDiagramOverlay = props.appearance
          return <div data-spy-diagram={props.appearance}>{props.children}</div>
        },
      },
      strategies: fallbackReadingKit.strategies,
    })

    const spyVolume: EbookVolumeDefinition = {
      templateKey: 'test/spy-vol',
      templateVersion: 1,
      kitVersion: 1,
      supportedSchemaVersions: [1],
      supportedBlockKinds: ['section-heading', 'page-note', 'example-box', 'dialogue', 'cue-table', 'illustration-gallery', 'labeled-diagram'],
      modes: ['crafted', 'reading'],
      kit: spyKit,
    }

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'test/spy-vol',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'lesson',
          blocks: [
            { blockId: 'b-h', kind: 'section-heading', appearance: 'tag-a', payload: { title: '제목', level: 2 } },
            { blockId: 'b-n', kind: 'page-note', appearance: 'prose', payload: { tone: 'info', marker: '①', level: 3, body: '노트' } },
            { blockId: 'b-e', kind: 'example-box', appearance: 'warmup', payload: { lines: [{ lineId: 'el1', text: '예시' }] } },
            {
              blockId: 'b-d',
              kind: 'dialogue',
              appearance: 'chat',
              payload: { speakers: [{ speakerId: 's1', name: '민수' }], lines: [{ lineId: 'dl1', speakerId: 's1', text: '안녕' }] },
            },
            {
              blockId: 'b-t',
              kind: 'cue-table',
              appearance: 'blue-head',
              payload: { headers: ['A'], rows: [{ lineId: 'tl1', cells: ['가'] }] },
            },
            {
              blockId: 'b-g',
              kind: 'illustration-gallery',
              appearance: 'grid-4',
              payload: { items: [{ itemId: 'gi1', assetId: 'img-1', alt: '그림 1' }] },
            },
            {
              blockId: 'b-ld',
              kind: 'labeled-diagram',
              appearance: 'overlay',
              payload: { assetId: 'img-2', alt: '도표', hotspots: [{ itemId: 'hs1', label: '표시', x: 50, y: 50 }] },
            },
          ],
        },
      ],
    }

    render(<EbookChapterRenderer document={doc} host={makeHost()} volume={spyVolume} mode="crafted" />)
    expect(received).toEqual({
      SectionHeading: 'tag-a',
      NoteCallout: { appearance: 'prose', marker: '①', level: 3 },
      ExampleFrame: 'warmup',
      DialogueItem: 'chat',
      CueTable: 'blue-head',
      IllustrationGallery: 'grid-4',
      LabeledDiagramOverlay: 'overlay',
    })
  })

  it('groups dialogue translations below dialogue when appearance is translation-box (D5) in KGIU kit and sets lang + hides duplicate translations (D1)', async () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '20',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'd-box',
              kind: 'dialogue',
              appearance: 'translation-box',
              payload: {
                speakers: [
                  { speakerId: 'a', name: '수진' },
                  { speakerId: 'b', name: '민호' },
                ],
                lines: [
                  { lineId: 'dl-1', speakerId: 'a', text: '오늘 날씨가 좋네요.' },
                  { lineId: 'dl-2', speakerId: 'b', text: 'OK' },
                ],
              },
            },
            {
              blockId: 'ex-dup',
              kind: 'example-box',
              appearance: 'prose',
              payload: {
                lines: [
                  { lineId: 'ex-l1', text: 'Hello' },
                  { lineId: 'ex-l2', text: '안녕하세요.' },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      showTranslation: true,
      translationLang: 'en',
      translations: {
        'line:dl-1': 'The weather is nice today.',
        'line:dl-2': 'OK',
        'line:ex-l1': 'Hello',
        'line:ex-l2': 'Hello there.',
      },
    })

    const kgiuAdv = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(kgiuAdv).not.toBeNull()
    const { container, rerender } = render(<EbookChapterRenderer document={doc} host={host} volume={kgiuAdv} mode="crafted" />)
    expect(container.querySelector('[data-ebook-root]')?.getAttribute('lang')).toBe('ko')

    const dialogueEl = container.querySelector('[data-block="d-box"]')!
    const box = dialogueEl.querySelector('[data-dialogue-translation-box]')
    expect(box).not.toBeNull()
    expect(box?.getAttribute('lang')).toBe('en')
    expect(box?.textContent).toContain('The weather is nice today.')
    expect(box?.textContent).not.toContain('OK')

    // Per-line translations should NOT be duplicated inside the lines when appearance=translation-box
    const lineNodes = dialogueEl.querySelectorAll('[data-kgiu-dialogue-item="translation-box"]')
    expect(lineNodes.length).toBe(2)
    expect(lineNodes[0]?.textContent).not.toContain('The weather is nice today.')

    // Identical-to-source translation in example-box is hidden; distinct translation carries lang="en"
    const exEl = container.querySelector('[data-block="ex-dup"]')!
    const exTrs = exEl.querySelectorAll('.eb-example-line-translation')
    expect(exTrs.length).toBe(1)
    expect(exTrs[0]?.textContent).toBe('Hello there.')
    expect(exTrs[0]?.getAttribute('lang')).toBe('en')

    // Turning showTranslation off removes the translation box
    rerender(<EbookChapterRenderer document={doc} host={{ ...host, showTranslation: false }} volume={kgiuAdv} mode="crafted" />)
    expect(container.querySelector('[data-dialogue-translation-box]')).toBeNull()
  })

  it('scopes content-visibility: auto to KGIU series CSS (never Core primitives.css) and supports nested ** and == both ways (D11)', () => {
    const coreCss = readFileSync(join(here, '..', 'src', 'core', 'styles', 'primitives.css'), 'utf8')
    expect(coreCss).not.toMatch(/content-visibility\s*:/)

    const kgiuCss = readFileSync(
      join(here, '..', 'src', 'series', 'korean-grammar-in-use', 'styles', 'series.css'),
      'utf8',
    )
    expect(kgiuCss).toMatch(/\[data-book\^="korean-grammar-in-use\/"\][\s\S]*\[data-page-id\][\s\S]*content-visibility:\s*auto/)

    const { container: c1 } = render(<p>{renderInlineEmphasis('**==b:동사==**')}</p>)
    expect(c1.querySelector('strong mark[data-evidence="b"]')?.textContent).toBe('동사')
    expect(c1.textContent).toBe('동사')

    const { container: c2 } = render(<p>{renderInlineEmphasis('==b:**동사**==')}</p>)
    expect(c2.querySelector('mark[data-evidence="b"] strong')?.textContent).toBe('동사')
    expect(c2.textContent).toBe('동사')
  })
})

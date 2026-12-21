import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectEbookDocumentIds,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  findUnexpectedLocalizedText,
  readingPassageParagraphSchema,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type PassageBlock = Extract<EbookBlock, { kind: 'reading-passage' }>

function passage(markers: Array<string | undefined>): PassageBlock {
  return {
    kind: 'reading-passage',
    blockId: 'rp1',
    payload: {
      title: '우리 동네 이야기',
      paragraphs: markers.map((marker, idx) => ({
        lineId: `rp1-l${String(idx + 1)}`,
        text: `동네에 작은 가게가 ${String(idx + 1)}개 있다.`,
        ...(marker === undefined ? {} : { marker }),
      })),
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-6',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'reading', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
    ...overrides,
  }
}

describe('S8 reading-passage paragraph marker: schema', () => {
  it('accepts markers of one to three characters, counted as characters', () => {
    expect(ebookBlockSchema.safeParse(passage(['1', '2', undefined])).success).toBe(true)
    expect(ebookBlockSchema.safeParse(passage(['가', '나다', '10a'])).success).toBe(true)
  })

  it('rejects an empty, blank or too long marker', () => {
    expect(ebookBlockSchema.safeParse(passage([''])).success).toBe(false)
    expect(ebookBlockSchema.safeParse(passage(['  '])).success).toBe(false)
    expect(ebookBlockSchema.safeParse(passage(['1234'])).success).toBe(false)
  })

  it('rejects two paragraphs of one passage with the same marker, because questions refer to the marker', () => {
    const result = ebookBlockSchema.safeParse(passage(['1', '2', '1']))
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['payload', 'paragraphs', 2, 'marker'])
  })

  it('keeps a paragraph without marker exactly as before', () => {
    const parsed = ebookBlockSchema.parse(passage([undefined]))
    expect(parsed.kind === 'reading-passage' && 'marker' in parsed.payload.paragraphs[0]!).toBe(false)
  })

  it('reads the marker on an old client as a passage without markers (the field is dropped, the block still shows)', () => {
    const oldParagraph = readingPassageParagraphSchema.omit({ marker: true })
    const oldPassage = z.object({ title: z.string().optional(), paragraphs: z.array(oldParagraph).min(1) })
    const parsed = oldPassage.parse(passage(['1', '2']).payload)
    expect(parsed.paragraphs.map((para) => 'marker' in para)).toEqual([false, false])
  })

  it('checks the marker with the source-language guard', () => {
    const doc = docOf(passage(['ạ']))
    expect(findUnexpectedLocalizedText(doc).map((issue) => issue.path)).toEqual(['pages[0].blocks[0].payload.paragraphs[0].marker'])
  })
})

describe('S8 reading-passage paragraph marker: ids, translation keys and diff', () => {
  it('adds no id and no translation key', () => {
    const withMarkers = docOf(passage(['1', '2']))
    const without = docOf(passage([undefined, undefined]))
    expect(ebookChapterDocumentSchema.safeParse(withMarkers).success).toBe(true)
    expect([...collectEbookDocumentIds(withMarkers)]).toEqual([...collectEbookDocumentIds(without)])
    expect(extractTranslationKeys(withMarkers)).toEqual(extractTranslationKeys(without))
  })

  it('does not ask for a new exerciseVersion when markers change, since a passage holds no answers', () => {
    expect(diffExerciseSemantics(docOf(passage(['1', '2'])), docOf(passage(['2', '1'])))).toEqual([])
  })
})

describe('S8 reading-passage paragraph marker: renderer', () => {
  it('draws a square marker before the paragraph that carries one, and nothing for the others', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(passage(['1', undefined, '3']))} host={makeHost()} />)
    const markers = [...container.querySelectorAll('[data-paragraph-marker]')]
    expect(markers.map((marker) => marker.textContent)).toEqual(['1', '3'])
    expect(markers[0]!.className).toContain('eb-paragraph-marker')
    const firstParagraph = markers[0]!.closest('[data-paragraph]')
    expect(firstParagraph?.textContent?.startsWith('1')).toBe(true)
  })

  it('renders the same passage without marker elements when no paragraph has one', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(passage([undefined, undefined]))} host={makeHost()} />)
    expect(container.querySelectorAll('[data-paragraph-marker]')).toHaveLength(0)
    expect(container.querySelectorAll('[data-paragraph]')).toHaveLength(2)
  })
})

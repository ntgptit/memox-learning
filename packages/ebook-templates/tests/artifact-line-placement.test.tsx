import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  splitArtifactLines,
  type ArtifactLinePlacement,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const FAMILY_GROOM = '강민수 · 문은숙의 차남 재석'
const FAMILY_BRIDE = '이승호 · 김민주의 장녀 윤미'

type Placement = 'opening' | 'closing' | undefined

function invitation(placements: readonly [Placement, Placement, Placement, Placement]): EbookBlock {
  const texts = [
    '봄꽃 향기 속에서 여러 어른들과 친지분들을 모시고 또 하나의 인생을 시작하려고 합니다.',
    '꼭 참석하셔서 저희들의 출발을 축복해 주시기 바랍니다.',
    FAMILY_GROOM,
    FAMILY_BRIDE,
  ]
  return {
    blockId: 'u11-p207-card',
    kind: 'artifact-card',
    payload: {
      variant: 'invitation',
      title: '모시는 글',
      fields: [
        { fieldId: 'u11-p207-card-5', label: '일시', value: '2011년 4월 2일 (토요일) 오후 2:00' },
        { fieldId: 'u11-p207-card-6', label: '장소', value: '행복웨딩홀 2층' },
      ],
      lines: texts.map((text, idx) => ({
        lineId: `u11-p207-card-${String(idx + 1)}`,
        text,
        ...(placements[idx] === undefined ? {} : { placement: placements[idx] }),
      })),
    },
  }
}

function documentOf(block: EbookBlock): EbookChapterDocument {
  return ebookChapterDocumentSchema.parse({
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    templateKey: 'korean-general/book-4',
    pages: [{ pageId: 'u11-p207', pageOrder: 1, pageLabel: '207', pageKind: 'lesson', blocks: [block] }],
  })
}

function host(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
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
    showTranslation: false,
    translationLang: 'vi',
    translations: {},
  }
}

function textOrder(container: HTMLElement, texts: readonly string[]): string[] {
  const nodes = [...container.querySelectorAll('*')].filter((el) => el.children.length === 0 || [...el.childNodes].some((n) => n.nodeType === 3))
  const position = (text: string) => nodes.findIndex((el) => (el.textContent ?? '').includes(text))
  return [...texts].sort((a, b) => position(a) - position(b))
}

async function renderCard(block: EbookBlock, kit: 'fallback' | 'book-4') {
  const doc = documentOf(block)
  const volume = kit === 'fallback' ? null : await loadVolumeDefinition(doc.templateKey)
  return render(<EbookChapterRenderer document={doc} host={host()} volume={volume} mode={volume ? 'crafted' : 'reading'} />).container
}

describe('artifact-card line placement', () => {
  it('splits by position when no line has a placement, as before', () => {
    const lines: Array<{ lineId: string; placement?: ArtifactLinePlacement }> = [{ lineId: 'a' }, { lineId: 'b' }, { lineId: 'c' }]
    expect(splitArtifactLines(lines)).toEqual({ opening: [{ lineId: 'a' }, { lineId: 'b' }], closing: [{ lineId: 'c' }] })
    expect(splitArtifactLines([])).toEqual({ opening: [], closing: [] })
  })

  it('splits by placement once any line has one; a line without one opens', () => {
    const lines: Array<{ lineId: string; placement?: ArtifactLinePlacement }> = [
      { lineId: 'a' },
      { lineId: 'b', placement: 'closing' },
      { lineId: 'c', placement: 'opening' },
    ]
    expect(splitArtifactLines(lines)).toEqual({ opening: [lines[0], lines[2]], closing: [lines[1]] })
  })

  it.each(['fallback', 'book-4'] as const)('%s kit: without placement the last line still closes the card after the fields, in bold', async (kit) => {
    const container = await renderCard(invitation([undefined, undefined, undefined, undefined]), kit)
    const closing = [...container.querySelectorAll('[data-artifact-closing]')]
    expect(closing.map((el) => el.textContent)).toEqual([FAMILY_BRIDE])
    expect(closing[0]?.className).toContain('font-semibold')
    expect(textOrder(container, [FAMILY_GROOM, '행복웨딩홀 2층', FAMILY_BRIDE])).toEqual([FAMILY_GROOM, '행복웨딩홀 2층', FAMILY_BRIDE])
  })

  it.each(['fallback', 'book-4'] as const)('%s kit: with placement both family lines open the card before the fields and nothing is bold', async (kit) => {
    const container = await renderCard(invitation([undefined, undefined, 'opening', 'opening']), kit)
    expect(container.querySelectorAll('[data-artifact-closing]')).toHaveLength(0)
    expect(textOrder(container, [FAMILY_BRIDE, '일시', FAMILY_GROOM])).toEqual([FAMILY_GROOM, FAMILY_BRIDE, '일시'])
  })

  it.each(['fallback', 'book-4'] as const)('%s kit: a line marked closing goes after the fields in bold, wherever it stands', async (kit) => {
    const container = await renderCard(invitation(['closing', undefined, 'opening', 'opening']), kit)
    const closing = [...container.querySelectorAll('[data-artifact-closing]')]
    expect(closing).toHaveLength(1)
    expect(closing[0]?.textContent).toContain('봄꽃 향기')
    expect(closing[0]?.className).toContain('font-semibold')
    expect(textOrder(container, ['봄꽃 향기', '행복웨딩홀 2층', FAMILY_BRIDE])).toEqual([FAMILY_BRIDE, '행복웨딩홀 2층', '봄꽃 향기'])
  })

  it('rejects a placement outside opening and closing', () => {
    const block = invitation([undefined, undefined, undefined, undefined])
    const bad = structuredClone(block) as { payload: { lines: Array<Record<string, unknown>> } }
    bad.payload.lines[0]!.placement = 'middle'
    expect(() => documentOf(bad as unknown as EbookBlock)).toThrow()
  })
})

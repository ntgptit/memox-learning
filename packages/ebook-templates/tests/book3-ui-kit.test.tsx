import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT, KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK3_ARTIFACT_PAGE, BOOK3_ARTIFACT_TRANSLATIONS_VI } from '../fixtures/korean-general-book3-artifacts.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ARTIFACT_CARD_VARIANTS, CORE_BLOCK_KINDS, ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { getVolumeManifest, loadVolumeDefinition } from '../src/volumes/registry.ts'
import { expectPaletteMeetsAa, paletteModes, readVolumePalette } from './support/palette.ts'

afterEach(cleanup)

const BOOK = 'korean-general/book-3'
const PRINT_BANNERS = { primary: '#f04878', secondary: '#84cc54', tertiary: '#f09c18' } as const

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'korean-general-3', chapterId: 'unit-1', revisionId: 'lab' },
  t: (key) => key,
  controls: {
    Button: ({ children, onClick, disabled }) => (
      <button type="button" onClick={onClick} disabled={disabled}>
        {children}
      </button>
    ),
    Input: () => null,
    Textarea: () => null,
  },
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
  translations: KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI,
}

describe('Book 3 UI kit (WBS-EBK-VOL3-03)', () => {
  it('registers korean-general/book-3 with every core block kind and both modes', () => {
    const manifest = getVolumeManifest(BOOK)
    expect(manifest?.supportedBlockKinds).toEqual(CORE_BLOCK_KINDS)
    expect(manifest?.modes).toEqual(['crafted', 'reading'])
  })

  it('keeps the three print colour clusters as banners and passes WCAG AA in light and dark', () => {
    for (const mode of paletteModes(readVolumePalette(BOOK), BOOK)) {
      if (!mode.dark) expect(mode.tokens['--eb-banner'], `${mode.name} print banner`).toBe(PRINT_BANNERS[mode.accent])
      expectPaletteMeetsAa(mode)
    }
  })

  it('renders a chapter in crafted mode with the series kit, scoped to the book and its colour cluster', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    expect(volume?.templateKey).toBe(BOOK)
    const { container } = render(
      <EbookChapterRenderer document={{ ...KOREAN_GENERAL_UNIT1_DOCUMENT, chapterAccent: 'secondary' }} host={host} volume={volume} mode="crafted" />,
    )
    const root = container.querySelector(`[data-book="${BOOK}"]`)
    expect(root?.getAttribute('data-chapter-accent')).toBe('secondary')
    expect(container.querySelectorAll('[data-page-kind="chapter-opener"]')).toHaveLength(1)
    expect(container.textContent).toContain('알아봅시다')
  })
})

const BOOK3_VARIANTS = [
  'web-board',
  'qa-post',
  'email',
  'flyer',
  'recipe-card',
  'menu-board',
  'receipt',
  'bank-form',
  'classified-ad',
  'job-posting',
  'diary',
  'movie-card',
] as const

const ARTIFACT_DOCUMENT: EbookChapterDocument = {
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  templateKey: BOOK,
  pages: [BOOK3_ARTIFACT_PAGE],
}

async function renderArtifacts(document: EbookChapterDocument = ARTIFACT_DOCUMENT, mode: 'crafted' | 'reading' = 'crafted') {
  const volume = await loadVolumeDefinition(BOOK)
  return render(
    <EbookChapterRenderer
      document={document}
      host={{ ...host, translations: { ...host.translations, ...BOOK3_ARTIFACT_TRANSLATIONS_VI } }}
      volume={volume}
      mode={mode}
    />,
  )
}

describe('Book 3 artifact-card variants (WBS-EBK-VOL3-03, Macro Audit D3)', () => {
  it('lists the twelve Book 3 variants as known and the fixture parses against the document schema', () => {
    for (const variant of BOOK3_VARIANTS) expect(ARTIFACT_CARD_VARIANTS).toContain(variant)
    const parsed = ebookChapterDocumentSchema.safeParse(ARTIFACT_DOCUMENT)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
    const used = BOOK3_ARTIFACT_PAGE.blocks.flatMap((block) => (block.kind === 'artifact-card' ? [block.payload.variant] : []))
    expect([...new Set(used)]).toEqual([...BOOK3_VARIANTS])
  })

  it.each(['crafted', 'reading'] as const)('renders every variant with its own layout, title, fields and lines in %s mode', async (mode) => {
    const { container } = await renderArtifacts(ARTIFACT_DOCUMENT, mode)
    for (const block of BOOK3_ARTIFACT_PAGE.blocks) {
      if (block.kind !== 'artifact-card') continue
      const card = [...container.querySelectorAll(`[data-artifact-variant="${block.payload.variant}"]`)].find(
        (el) => el.querySelector('h3')?.textContent === block.payload.title,
      )
      expect(card, block.payload.variant).toBeTruthy()
      expect(card?.querySelector('h3')?.textContent).toBe(block.payload.title)
      for (const field of block.payload.fields ?? []) {
        expect(card?.textContent, `${block.payload.variant} ${field.fieldId}`).toContain(field.label)
      }
      for (const line of block.payload.lines ?? []) {
        expect(card?.textContent, `${block.payload.variant} ${line.lineId}`).toContain(line.text.replace(/^> /, '').replace(/\*\*/g, ''))
      }
    }
  })

  it('draws each variant with the layout of its real-world artifact', async () => {
    const { container } = await renderArtifacts()
    const card = (variant: string) => container.querySelector(`[data-artifact-variant="${variant}"]`)!
    expect(card('web-board').querySelector('[data-artifact-fields="meta"]')).not.toBeNull()
    expect(card('qa-post').querySelector('[data-artifact-lines="qa"]')?.textContent).toMatch(/^Q.*A/)
    expect(card('email').querySelectorAll('blockquote[data-artifact-quote]')).toHaveLength(1)
    expect(card('email').querySelector('blockquote')?.textContent).not.toContain('> ')
    expect(card('flyer').querySelector('[data-artifact-fields="chips"]')).not.toBeNull()
    expect(card('recipe-card').querySelectorAll('ol[data-artifact-lines="numbered"] > li')).toHaveLength(3)
    expect(card('menu-board').querySelector('[data-artifact-fields="leaders"]')?.textContent).toContain('7,500원')
    expect(card('receipt').querySelector('[data-artifact-fields="leaders"]')).not.toBeNull()
    expect(card('bank-form').querySelector('[data-artifact-fields="boxes"]')?.textContent).toContain('ⓒ 사용 목적')
    expect(card('classified-ad').querySelector('.eb-image-placeholder')).not.toBeNull()
    expect(card('job-posting').querySelectorAll('ul[data-artifact-lines="bullets"] > li')).toHaveLength(2)
    expect(card('diary').querySelector('[data-artifact-lines="ruled"]')).not.toBeNull()
  })

  it('turns an n/m movie rating into a bar and leaves other fields as rows', async () => {
    const { container } = await renderArtifacts()
    const movie = container.querySelector('[data-artifact-variant="movie-card"]')!
    const bar = movie.querySelector<HTMLElement>('[data-artifact-rating] > div')
    expect(bar?.style.width).toBe('86%')
    expect(movie.querySelector('[data-artifact-fields="rows"]')?.textContent).not.toContain('8.6/10')
    expect(movie.textContent).toContain('8.6/10')
  })

  it('shows line translations when translation is on and hides them when off', async () => {
    const { container } = await renderArtifacts()
    expect(container.querySelector('[data-artifact-variant="web-board"]')?.textContent).toContain('thư viện mở cửa lúc 9 giờ')
    expect(container.querySelector('[data-artifact-variant="email"] blockquote')?.textContent).toContain('Buổi họp bắt đầu')
    cleanup()
    const volume = await loadVolumeDefinition(BOOK)
    const off = render(
      <EbookChapterRenderer
        document={ARTIFACT_DOCUMENT}
        host={{ ...host, showTranslation: false, translations: BOOK3_ARTIFACT_TRANSLATIONS_VI }}
        volume={volume}
        mode="crafted"
      />,
    )
    expect(off.container.textContent).not.toContain('thư viện mở cửa lúc 9 giờ')
  })

  it('still falls back to the default card for an unknown variant', async () => {
    const block = BOOK3_ARTIFACT_PAGE.blocks[1]!
    if (block.kind !== 'artifact-card') throw new Error('fixture order changed')
    const document: EbookChapterDocument = {
      ...ARTIFACT_DOCUMENT,
      pages: [{ ...BOOK3_ARTIFACT_PAGE, blocks: [{ ...block, payload: { ...block.payload, variant: 'not-a-variant' } }] }],
    }
    const { container } = await renderArtifacts(document)
    const card = container.querySelector('[data-artifact-variant="not-a-variant"]')
    expect(card?.className).toContain('eb-chip-surface')
    expect(card?.textContent).toContain('도서관 이용 시간 변경 안내')
  })
})

describe('Book 3 artifact-card variants: review round 1 edge cases', () => {
  function single(payload: Record<string, unknown>): EbookChapterDocument {
    const base = BOOK3_ARTIFACT_PAGE.blocks[1]!
    return {
      ...ARTIFACT_DOCUMENT,
      pages: [{ ...BOOK3_ARTIFACT_PAGE, blocks: [{ ...base, payload: payload as never }] }],
    }
  }

  it.each(['classified-ad', 'movie-card'])('%s without a picture keeps the body in one full-width column', async (variant) => {
    const { container } = await renderArtifacts(single({ variant, title: '제목', fields: [{ fieldId: 'e-f1', label: '장르', value: '가족, 드라마' }] }))
    const card = container.querySelector(`[data-artifact-variant="${variant}"]`)!
    expect(card.className).not.toMatch(/sm:grid-cols-/)
    expect(card.querySelector('img, .eb-image-placeholder')).toBeNull()
  })

  it('lets a long leader value wrap instead of overflowing the card', async () => {
    const { container } = await renderArtifacts()
    const dd = [...container.querySelectorAll('[data-artifact-variant="menu-board"] [data-artifact-fields="leaders"] dd')].at(-1)!
    expect(dd.className).toContain('break-words')
    expect(dd.className).toContain('max-w-')
    expect(dd.className).toContain('min-w-0')
  })

  it('keeps "> " as text outside email and exposes the Q/A letters and step numbers to screen readers', async () => {
    const { container } = await renderArtifacts(single({ variant: 'qa-post', lines: [{ lineId: 'e-l1', text: '> 질문' }, { lineId: 'e-l2', text: '답' }] }))
    const qa = container.querySelector('[data-artifact-lines="qa"]')!
    expect(qa.textContent).toContain('> 질문')
    expect(qa.querySelector('[aria-hidden="true"]')).toBeNull()
    cleanup()
    const recipe = await renderArtifacts()
    const steps = recipe.container.querySelector('ol[data-artifact-lines="numbered"]')!
    expect(steps.querySelector('[aria-hidden="true"]')).toBeNull()
  })

  it.each([
    ['8.6/10', true],
    ['4/5', true],
    ['87/100', true],
    ['12/25', false],
    ['3/4', false],
    ['12/10', false],
    ['0/5', true],
  ])('treats %s as a rating: %s', async (value, isRating) => {
    const { container } = await renderArtifacts(single({ variant: 'movie-card', title: '영화', fields: [{ fieldId: 'e-f1', label: '평점', value }] }))
    expect(container.querySelector('[data-artifact-rating]') !== null).toBe(isRating)
    expect(container.textContent).toContain(value)
  })
})

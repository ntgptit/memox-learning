import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT, KOREAN_GENERAL_UNIT1_TRANSLATIONS_VI } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK456_ARTIFACT_PAGE, BOOK456_ARTIFACT_TRANSLATIONS_VI } from '../fixtures/korean-general-book456-artifacts.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ARTIFACT_CARD_VARIANTS, CORE_BLOCK_KINDS, ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { getVolumeManifest, listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'
import { darkBlock, expectPaletteMeetsAa, paletteModes, readVolumePalette, tokensOf, type ChapterAccent } from './support/palette.ts'

afterEach(cleanup)

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'korean-general-456', chapterId: 'unit-1', revisionId: 'lab' },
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

interface PrintPalette {
  book: string
  banners: Record<ChapterAccent, string>
  openerBands: Record<ChapterAccent, string>
  subbar: string
}

const PRINT: readonly PrintPalette[] = [
  {
    book: 'korean-general/book-4',
    banners: { primary: '#f35181', secondary: '#7ecc51', tertiary: '#f9990c' },
    openerBands: { primary: '#f35181', secondary: '#8dd35f', tertiary: '#f8a521' },
    subbar: '#b4c0c6',
  },
  {
    book: 'korean-general/book-5',
    banners: { primary: '#a87ac3', secondary: '#81cbd4', tertiary: '#a6d048' },
    openerBands: { primary: '#b3b0df', secondary: '#9bdacf', tertiary: '#bfe470' },
    subbar: '#b5c0c6',
  },
  {
    book: 'korean-general/book-6',
    banners: { primary: '#a988bf', secondary: '#79c5d3', tertiary: '#b0cb60' },
    openerBands: { primary: '#aeb4d8', secondary: '#96d2d2', tertiary: '#c6de84' },
    subbar: '#b3c1ca',
  },
]

describe('Books 4–6 UI kit (WBS-EBK-V456-03)', () => {
  it('registers the three volumes after books 1–3, each with every core block kind and both modes', () => {
    expect(listRegisteredVolumes().map((v) => v.templateKey).filter((key) => key.startsWith('korean-general/'))).toEqual([
      'korean-general/book-1',
      'korean-general/book-2',
      'korean-general/book-3',
      'korean-general/book-4',
      'korean-general/book-5',
      'korean-general/book-6',
    ])
    for (const { book } of PRINT) {
      const manifest = getVolumeManifest(book)
      expect(manifest?.templateKey).toBe(book)
      expect(manifest?.templateVersion).toBe(book === 'korean-general/book-4' ? 2 : 1)
      expect(manifest?.supportedBlockKinds).toEqual(CORE_BLOCK_KINDS)
      expect(manifest?.modes).toEqual(['crafted', 'reading'])
    }
  })

  it.each(PRINT)('$book keeps the print colours of its three clusters and passes WCAG AA in light and dark', ({ book, banners, openerBands, subbar }) => {
    const css = readVolumePalette(book)
    for (const mode of paletteModes(css, book)) {
      if (!mode.dark) {
        expect(mode.tokens['--eb-banner'], `${mode.name} print banner`).toBe(banners[mode.accent])
        expect(mode.tokens['--eb-opener-band'], `${mode.name} print opener band`).toBe(openerBands[mode.accent])
        expect(mode.tokens['--eb-subbar'], `${mode.name} print sub-part bar`).toBe(subbar)
      }
      expectPaletteMeetsAa(mode)
    }
  })

  it.each(PRINT)('$book overrides in dark mode every token a colour cluster sets in light mode', ({ book }) => {
    const css = readVolumePalette(book)
    const lightBase = Object.keys(tokensOf(css, `[data-book="${book}"]`))
    expect(Object.keys(tokensOf(css, darkBlock(`[data-book="${book}"]`))).sort()).toEqual(lightBase.sort())
    for (const accent of ['secondary', 'tertiary'] as const) {
      const light = Object.keys(tokensOf(css, `[data-book="${book}"][data-chapter-accent="${accent}"]`))
      const dark = Object.keys(tokensOf(css, darkBlock(`[data-book="${book}"][data-chapter-accent="${accent}"]`)))
      expect(dark.sort(), `${book} ${accent}`).toEqual(light.sort())
    }
  })

  it('paints the opener frame with the opener band and falls back to the banner for books 1–3', () => {
    const series = readFileSync(join(pkgRoot, 'src/series/korean-general/series.css'), 'utf8')
    expect(series).toMatch(/\.kg-opener-shell\s*\{\s*background-color:\s*var\(--eb-opener-band,\s*var\(--eb-banner\)\);/)
    for (const book of ['book-1', 'book-2', 'book-3']) {
      expect(readVolumePalette(`korean-general/${book}`)).not.toContain('--eb-opener-band')
    }
  })

  it.each(PRINT.map(({ book }) => book))('renders %s in crafted mode with its kit, scoped to the book and its colour cluster', async (book) => {
    const volume = await loadVolumeDefinition(book)
    expect(volume?.templateKey).toBe(book)
    const { container } = render(
      <EbookChapterRenderer document={{ ...KOREAN_GENERAL_UNIT1_DOCUMENT, chapterAccent: 'tertiary' }} host={host} volume={volume} mode="crafted" />,
    )
    const root = container.querySelector(`[data-book="${book}"]`)
    expect(root?.getAttribute('data-chapter-accent')).toBe('tertiary')
    const opener = book === 'korean-general/book-4' ? '[data-b4-page="opener"]' : '.kg-opener-shell'
    expect(container.querySelectorAll(`[data-page-kind="chapter-opener"] ${opener}`)).toHaveLength(1)
    expect(container.textContent).toContain('알아봅시다')
  })
})

const NEW_VARIANTS = [
  'news-article',
  'headline-clipping',
  'invitation',
  'obituary',
  'bio-card',
  'dictionary-entry',
  'ad-slogan',
  'lyrics',
  'survey-form',
] as const

const ARTIFACT_DOCUMENT: EbookChapterDocument = {
  ...KOREAN_GENERAL_UNIT1_DOCUMENT,
  templateKey: 'korean-general/book-5',
  pages: [BOOK456_ARTIFACT_PAGE],
}

type ArtifactBlock = Extract<EbookChapterDocument['pages'][number]['blocks'][number], { kind: 'artifact-card' }>

function artifactBlock(blockId: string): ArtifactBlock {
  const block = BOOK456_ARTIFACT_PAGE.blocks.find((b) => b.blockId === blockId)
  if (block?.kind !== 'artifact-card') throw new Error(`fixture has no artifact ${blockId}`)
  return block
}

async function renderArtifacts(document: EbookChapterDocument = ARTIFACT_DOCUMENT, mode: 'crafted' | 'reading' = 'crafted', showTranslation = true) {
  const volume = await loadVolumeDefinition('korean-general/book-5')
  return render(
    <EbookChapterRenderer
      document={document}
      host={{ ...host, showTranslation, translations: { ...host.translations, ...BOOK456_ARTIFACT_TRANSLATIONS_VI } }}
      volume={volume}
      mode={mode}
    />,
  )
}

function cardOf(container: HTMLElement, blockId: string): Element {
  const card = container.querySelector(`[data-block="${blockId}"] [data-artifact-variant]`)
  if (!card) throw new Error(`no card rendered for ${blockId}`)
  return card
}

describe('Books 4–6 artifact-card variants (WBS-EBK-V456-03, Macro Audit section 5)', () => {
  it('lists the nine new variants as known, leaves syllabus and resume-form to existing kinds, and the fixture parses', () => {
    for (const variant of NEW_VARIANTS) expect(ARTIFACT_CARD_VARIANTS).toContain(variant)
    expect(ARTIFACT_CARD_VARIANTS).not.toContain('syllabus')
    expect(ARTIFACT_CARD_VARIANTS).not.toContain('resume-form')
    const parsed = ebookChapterDocumentSchema.safeParse(ARTIFACT_DOCUMENT)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
    const used = BOOK456_ARTIFACT_PAGE.blocks.flatMap((block) => (block.kind === 'artifact-card' ? [block.payload.variant] : []))
    expect([...new Set(used)]).toEqual([...NEW_VARIANTS])
  })

  it.each(['crafted', 'reading'] as const)('renders every variant with its own layout and all of its text in %s mode', async (mode) => {
    const { container } = await renderArtifacts(ARTIFACT_DOCUMENT, mode)
    for (const block of BOOK456_ARTIFACT_PAGE.blocks) {
      if (block.kind !== 'artifact-card') continue
      const card = cardOf(container, block.blockId)
      expect(card.getAttribute('data-artifact-variant')).toBe(block.payload.variant)
      const text = card.textContent ?? ''
      for (const part of (block.payload.title ?? '').split('\n')) expect(text, `${block.blockId} title`).toContain(part)
      for (const field of block.payload.fields ?? []) {
        expect(text, `${block.blockId} ${field.fieldId}`).toContain(field.label)
        expect(text, `${block.blockId} ${field.fieldId}`).toContain(field.value)
      }
      for (const line of block.payload.lines ?? []) {
        for (const part of line.text.split('\n')) expect(text, `${block.blockId} ${line.lineId}`).toContain(part)
      }
    }
  })

  it('draws a news article as headline, deck, photo, body and a source line', async () => {
    const { container } = await renderArtifacts()
    const news = cardOf(container, 'b456-a01-news')
    expect(news.querySelector('h3')?.textContent).toBe('동네 도서관, 밤 10시까지 문 연다')
    expect(news.querySelector('[data-artifact-deck]')?.textContent).toBe('퇴근 후 이용하는 주민 늘어')
    expect(news.querySelector('.eb-image-placeholder')).not.toBeNull()
    expect(news.querySelectorAll('[data-artifact-lines="article"] > *')).toHaveLength(2)
    expect(news.querySelector('[data-artifact-fields="source"]')?.textContent).toContain('2026.05.12')
    const plain = cardOf(container, 'b456-a02-news-plain')
    expect(plain.querySelector('h3, [data-artifact-deck], img, .eb-image-placeholder')).toBeNull()
    expect(plain.querySelector('[data-artifact-fields="source"] dd')?.className).toContain('break-words')
  })

  it('draws a headline clipping as a torn slip with the headline and short centred lines', async () => {
    const { container } = await renderArtifacts()
    const clip = cardOf(container, 'b456-a03-clip')
    expect(clip.querySelector('[data-artifact-torn]')?.getAttribute('aria-hidden')).toBe('true')
    expect(clip.querySelector('h3')?.className).toContain('whitespace-pre-line')
    expect(clip.querySelectorAll('[data-artifact-lines="centered"] > *')).toHaveLength(2)
    const short = cardOf(container, 'b456-a04-clip-short')
    expect(short.querySelector('h3')?.className).toContain('break-words')
    expect(short.querySelector('h3')?.className).toContain('max-w-full')
    expect(short.querySelector('[data-artifact-lines]')).toBeNull()
  })

  it('puts the ceremony details between the opening lines and the closing line, with a sober frame for an obituary', async () => {
    const { container } = await renderArtifacts()
    const invite = cardOf(container, 'b456-a05-invite')
    expect(invite.getAttribute('data-artifact-tone')).toBe('celebration')
    const order = [...invite.querySelectorAll('[data-artifact-lines="opening"], [data-artifact-fields="ceremony"], [data-artifact-closing]')].map(
      (el) => el.getAttribute('data-artifact-lines') ?? el.getAttribute('data-artifact-fields') ?? 'closing',
    )
    expect(order).toEqual(['opening', 'ceremony', 'closing'])
    expect(invite.querySelector('[data-artifact-closing]')?.textContent).toContain('오셔서 축하해 주시면 감사하겠습니다.')
    const obit = cardOf(container, 'b456-a06-obit')
    expect(obit.getAttribute('data-artifact-tone')).toBe('mourning')
    expect(obit.className).not.toContain('eb-accent')
    expect(obit.querySelector('[data-artifact-lines="opening"]')).toBeNull()
    expect(obit.querySelector('[data-artifact-closing]')?.textContent).toBe('삼가 고인의 명복을 빕니다.')
    for (const el of obit.querySelectorAll('[data-artifact-fields="ceremony"], [data-artifact-closing]')) expect(el.className).toContain('max-w-full')
  })

  it('draws a bio card with the portrait, name and years beside the bullet list, and one column without a portrait', async () => {
    const { container } = await renderArtifacts()
    const bio = cardOf(container, 'b456-a07-bio')
    expect(bio.className).toMatch(/sm:grid-cols-/)
    expect(bio.querySelector('figure .eb-image-placeholder')).not.toBeNull()
    expect(bio.querySelector('figure')?.textContent).toContain('1901~1975')
    expect(bio.querySelectorAll('ul[data-artifact-lines="bullets"] > li')).toHaveLength(3)
    const plain = cardOf(container, 'b456-a08-bio-plain')
    expect(plain.className).not.toMatch(/sm:grid-cols-/)
    expect(plain.querySelector('img, .eb-image-placeholder')).toBeNull()
    expect(plain.querySelector('h3')?.className).toContain('break-words')
  })

  it('numbers dictionary senses and keeps field labels for screen readers only', async () => {
    const { container } = await renderArtifacts()
    const dict = cardOf(container, 'b456-a09-dict')
    const senses = dict.querySelectorAll('ol[data-artifact-lines="senses"] > li')
    expect(senses).toHaveLength(3)
    expect(senses[1]?.textContent).toMatch(/^2/)
    expect(dict.querySelector('[data-artifact-fields="tags"] dt')?.className).toContain('sr-only')
    expect(dict.querySelector('[data-artifact-fields="tags"] dd')?.textContent).toBe('명')
  })

  it('keeps the phone number on the slogan row and the advertiser under it', async () => {
    const { container } = await renderArtifacts()
    const ad = cardOf(container, 'b456-a10-slogan')
    const row = ad.querySelector('[data-artifact-slogan-row]')
    expect(row?.textContent).toContain('깨끗한 집, 하루면 충분합니다')
    expect(row?.textContent).toContain('1500-0000')
    expect(ad.querySelector('[data-artifact-lines="signature"]')?.textContent).toBe('반짝 청소 서비스')
    const plain = cardOf(container, 'b456-a11-slogan-plain')
    expect(plain.querySelector('[data-artifact-lines], [data-artifact-fields]')).toBeNull()
  })

  it('draws lyrics as a song card with a decorative note and one line per verse', async () => {
    const { container } = await renderArtifacts()
    const song = cardOf(container, 'b456-a12-lyrics')
    expect(song.querySelector('[data-artifact-note]')?.getAttribute('aria-hidden')).toBe('true')
    expect(song.querySelectorAll('[data-artifact-lines="verse"] > *')).toHaveLength(4)
    for (const row of song.querySelectorAll('[data-artifact-lines="verse"] > *')) expect(row.className).toContain('max-w-full')
    expect(song.querySelector('[data-artifact-lines="verse"]')?.className).toContain('max-w-full')
    expect(song.querySelector('.eb-image-placeholder')).not.toBeNull()
  })

  it('numbers survey questions, puts the choices on their own row and draws an answer rule under open questions', async () => {
    const { container } = await renderArtifacts()
    const survey = cardOf(container, 'b456-a13-survey')
    const questions = survey.querySelectorAll('ol[data-artifact-lines="survey"] > li')
    expect(questions).toHaveLength(3)
    expect(questions[0]?.textContent).toMatch(/^\(1\)/)
    expect(survey.querySelectorAll('[data-artifact-options]')).toHaveLength(2)
    expect(survey.querySelector('[data-artifact-options]')?.textContent).toBe('① 운동 ② 독서 ③ 여행 ④ 기타')
    const rules = survey.querySelectorAll('[data-artifact-answer-rule]')
    expect(rules).toHaveLength(1)
    expect(rules[0]?.getAttribute('aria-hidden')).toBe('true')
    expect(questions[1]?.querySelector('[data-artifact-answer-rule]')).not.toBeNull()
    expect(questions[0]?.textContent).toContain('Cuối tuần bạn thường làm gì?')
  })

  it('shows line translations only when translation is on', async () => {
    const on = await renderArtifacts()
    expect(cardOf(on.container, 'b456-a01-news').textContent).toContain('mở cửa đến 10 giờ tối')
    expect(cardOf(on.container, 'b456-a05-invite').textContent).toContain('Rất mong quý vị đến chung vui.')
    expect(cardOf(on.container, 'b456-a09-dict').textContent).toContain('Nền tảng nơi con người')
    cleanup()
    const off = await renderArtifacts(ARTIFACT_DOCUMENT, 'crafted', false)
    for (const text of ['mở cửa đến 10 giờ tối', 'Rất mong quý vị', 'Nền tảng nơi con người', 'Cuối tuần bạn']) {
      expect(off.container.textContent).not.toContain(text)
    }
  })

  it('still draws the default card for these variants in an app that does not know them', async () => {
    const block = artifactBlock('b456-a05-invite')
    const document: EbookChapterDocument = {
      ...ARTIFACT_DOCUMENT,
      pages: [{ ...BOOK456_ARTIFACT_PAGE, blocks: [{ ...block, payload: { ...block.payload, variant: 'invitation-from-the-future' } }] }],
    }
    const { container } = await renderArtifacts(document)
    const card = container.querySelector('[data-artifact-variant="invitation-from-the-future"]')
    expect(card?.className).toContain('eb-chip-surface')
    expect(card?.textContent).toContain('김하늘 · 이바다 결혼합니다')
  })
})

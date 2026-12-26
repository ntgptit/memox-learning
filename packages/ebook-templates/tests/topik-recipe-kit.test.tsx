import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema } from '../src/core/schema/index.ts'
import { getVolumeManifest, loadVolumeDefinition } from '../src/volumes/registry.ts'
import { TOPIK_RECIPE_SAMPLE_DOCUMENT } from '../fixtures/topik-recipe-sample.ts'
import { expectPaletteMeetsAa, paletteModes, readVolumePalette } from './support/palette.ts'

afterEach(cleanup)

const BOOK = 'topik/topik-2-recipe'
const PRINT_BANDS = { primary: '#b8bdcd', secondary: '#c8bbcc', tertiary: '#b2c8ac', quaternary: '#d7beb9' } as const
/** The band of a chapter opener is the hanji texture (series/topik/ui/ornaments.tsx), and the series has no sub-part bar. */
const TOPIK_BAND = { band: '--tr-hanji', subbar: false } as const
const volumeDir = join(dirname(fileURLToPath(import.meta.url)), '../src/volumes/topik/topik-2-recipe')
const seriesDir = join(dirname(fileURLToPath(import.meta.url)), '../src/series/topik')

function makeHost(): EbookRuntimeHost {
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
  }
}

async function renderSample(accent: 'primary' | 'secondary' | 'tertiary' = 'primary') {
  const volume = await loadVolumeDefinition(BOOK)
  if (!volume) throw new Error('volume not registered')
  return render(<EbookChapterRenderer document={{ ...TOPIK_RECIPE_SAMPLE_DOCUMENT, chapterAccent: accent }} host={makeHost()} volume={volume} mode="crafted" />)
}

describe('topik/topik-2-recipe kit', () => {
  it('is registered with its own manifest and parses the self-written sample', () => {
    expect(getVolumeManifest(BOOK)).toMatchObject({ templateKey: BOOK, kitVersion: 1, supportedSchemaVersions: [1] })
    expect(ebookChapterDocumentSchema.safeParse(TOPIK_RECIPE_SAMPLE_DOCUMENT).success).toBe(true)
  })

  it('keeps the level bands of the print and passes WCAG AA in light and dark', () => {
    for (const mode of paletteModes(readVolumePalette(BOOK), BOOK, ['primary', 'secondary', 'tertiary', 'quaternary'])) {
      if (!mode.dark) expect(mode.tokens['--tr-hanji'], `${mode.name} print band`).toBe(PRINT_BANDS[mode.accent])
      expectPaletteMeetsAa(mode, TOPIK_BAND)
    }
  })

  it('shares no visual code with the korean-general series', () => {
    const files = [volumeDir, seriesDir]
      .flatMap((dir) => readdirSync(dir, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile() && /\.(?:tsx?|css)$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name))
    expect(files.length).toBeGreaterThanOrEqual(15)
    expect(files.map((file) => readFileSync(file, 'utf8')).join('\n')).not.toMatch(/series\/korean-general|kg-/)
  })

  it('draws every component of the design analysis', async () => {
    const { container } = await renderSample()
    const root = container.querySelector(`[data-book="${BOOK}"]`)
    expect(root?.getAttribute('data-chapter-accent')).toBe('primary')
    expect(container.querySelector('[data-tr-opener]')).not.toBeNull()
    expect(container.querySelectorAll('[data-section-variant="numbered"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-section-variant="label"]')).toHaveLength(3)
    expect(container.querySelector('[data-section-variant="label"] .tr-label-tail')?.textContent).toBe('황금 레시피')
    expect(container.querySelector('[data-section-variant="tab"]')?.textContent).toContain('예상문제')
    expect(container.querySelector('[data-section-variant="exam-pill"]')?.textContent).toContain('3급 실전모의고사')
    expect(container.querySelector('.tr-recipe-card .tr-pot')).not.toBeNull()
    expect(container.querySelector('.tr-haeseol .tr-haeseol-pill')?.textContent).toBe('해설')
    expect(container.querySelector('.tr-example .tr-example-label')?.textContent).toBe('〈그래프〉')
    expect(container.querySelector('.tr-ranking-pill')?.textContent).toBe('Ranking 05')
    expect(container.querySelectorAll('[data-chart-option]')).toHaveLength(8)
    expect(container.querySelector('[data-tr-page="exam-cover"] h1')?.textContent).toBe('실전모의고사')
    expect(container.querySelectorAll('.tr-item-number').length).toBeGreaterThan(0)
  })

  it('lets wide content scroll in its own region: the paper frame does not clip', async () => {
    const { container } = await renderSample()
    const papers = [...container.querySelectorAll('.tr-paper')]
    expect(papers.length).toBeGreaterThan(0)
    for (const paper of papers) expect(paper.className).not.toMatch(/(^|\s)overflow-(hidden|clip)(\s|$)/)
    expect(container.querySelector('[data-tr-opener]')?.className).toMatch(/overflow-hidden/)
  })

  it('scopes the level colour to the chapter accent', async () => {
    const { container } = await renderSample('tertiary')
    expect(container.querySelector(`[data-book="${BOOK}"]`)?.getAttribute('data-chapter-accent')).toBe('tertiary')
  })
})

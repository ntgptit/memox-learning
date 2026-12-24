import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { CHART_PALETTE_SIZE } from '../src/core/blocks/chart-geometry.ts'
import { contrast, darkBlock, readVolumePalette, type ChapterAccent } from './support/palette.ts'

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIN_SERIES_DISTANCE = 0.08
const MIN_PAPER_CONTRAST = 3
const MIN_ACCENT_HUE_GAP = 30
const MIN_SERIES_HUE_GAP = 25
const NEUTRAL_CHROMA = 0.04
const MIN_SERIES_CHROMA = 0.09
const NEAR_HUE_GAP = 45
const MIN_TONE_LIGHTNESS_GAP = 0.1
const BOOKS = [...[1, 2, 3, 4, 5, 6].map((n) => `korean-general/book-${String(n)}`), 'topik/topik-2-recipe']
const ACCENTS: ChapterAccent[] = ['primary', 'secondary', 'tertiary']

function blockTokens(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const body = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? ''
  const out: Record<string, string> = {}
  for (const match of body.matchAll(/(--eb-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6}|var\(--eb-accent\))\s*;/g)) out[match[1]!] = match[2]!.toLowerCase()
  return out
}

function linear(channel: number): number {
  const s = channel / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function oklab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((offset) => linear(Number.parseInt(hex.slice(offset, offset + 2), 16))) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function lch(hex: string): { lightness: number; chroma: number; hue: number } {
  const [lightness, a, b] = oklab(hex)
  return { lightness, chroma: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }
}

function hueGap(a: number, b: number): number {
  const gap = Math.abs(a - b) % 360
  return Math.min(gap, 360 - gap)
}

function distance(a: string, b: string): number {
  const [p, q] = [oklab(a), oklab(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}

const primitives = readFileSync(join(pkgRoot, 'src/core/styles/primitives.css'), 'utf8')
const defaultLight = blockTokens(primitives, ':where([data-ebook-root])')
const defaultDark = { ...defaultLight, ...blockTokens(primitives, `:where(${darkBlock('[data-ebook-root]')})`) }

interface ChartMode {
  name: string
  paper: string
  colours: string[]
}

function resolveColours(tokens: Record<string, string>, accent: string): string[] {
  return Array.from({ length: CHART_PALETTE_SIZE }, (_, idx) => {
    const value = tokens[`--eb-chart-${String(idx + 1)}`]
    if (value === undefined) throw new Error(`missing --eb-chart-${String(idx + 1)}`)
    return value === 'var(--eb-accent)' ? accent : value
  })
}

function bookModes(book: string): ChartMode[] {
  const css = readVolumePalette(book)
  const light = blockTokens(css, `[data-book="${book}"]`)
  const dark = blockTokens(css, darkBlock(`[data-book="${book}"]`))
  return ACCENTS.flatMap((accent) => {
    const lightCluster = accent === 'primary' ? {} : blockTokens(css, `[data-book="${book}"][data-chapter-accent="${accent}"]`)
    const darkCluster = accent === 'primary' ? {} : blockTokens(css, darkBlock(`[data-book="${book}"][data-chapter-accent="${accent}"]`))
    const lightTokens = { ...defaultLight, ...light, ...lightCluster }
    const darkTokens = { ...defaultDark, ...light, ...lightCluster, ...dark, ...darkCluster }
    return [
      { name: `${book} light ${accent}`, paper: lightTokens['--eb-paper']!, colours: resolveColours(lightTokens, lightTokens['--eb-accent']!) },
      { name: `${book} dark ${accent}`, paper: darkTokens['--eb-paper']!, colours: resolveColours(darkTokens, darkTokens['--eb-accent']!) },
    ]
  })
}

const defaultModes: ChartMode[] = [
  { name: 'default light', paper: '#ffffff', colours: resolveColours(defaultLight, '#4f46e5') },
  { name: 'default dark', paper: '#18181b', colours: resolveColours(defaultDark, '#818cf8') },
]

describe('chart series colours of every kit', () => {
  const modes = [...defaultModes, ...BOOKS.flatMap(bookModes)]

  it('covers every volume, chapter accent and colour scheme', () => {
    expect(modes).toHaveLength(2 + BOOKS.length * ACCENTS.length * 2)
  })

  it.each(modes.map((mode) => [mode.name, mode] as const))('%s: series 1 is the chapter accent and no other series is close to it or to each other', (_name, mode) => {
    expect(new Set(mode.colours).size).toBe(CHART_PALETTE_SIZE)
    mode.colours.forEach((a, i) => {
      mode.colours.slice(i + 1).forEach((b, offset) => {
        expect(distance(a, b), `series ${String(i + 1)} ${a} vs series ${String(i + offset + 2)} ${b}`).toBeGreaterThanOrEqual(MIN_SERIES_DISTANCE)
      })
    })
  })

  it.each(modes.map((mode) => [mode.name, mode] as const))('%s: no coloured series shares a hue with the chapter accent or with another series', (_name, mode) => {
    const [accent, ...rest] = mode.colours.map((colour) => ({ colour, ...lch(colour) }))
    const coloured = rest.filter((series) => series.chroma > NEUTRAL_CHROMA)
    for (const series of coloured) {
      expect(hueGap(series.hue, accent!.hue), `${series.colour} vs accent ${accent!.colour}`).toBeGreaterThanOrEqual(MIN_ACCENT_HUE_GAP)
    }
    coloured.forEach((a, i) => {
      for (const b of coloured.slice(i + 1)) expect(hueGap(a.hue, b.hue), `${a.colour} vs ${b.colour}`).toBeGreaterThanOrEqual(MIN_SERIES_HUE_GAP)
    })
  })

  it.each(modes.map((mode) => [mode.name, mode] as const))('%s: series that share a tone differ in lightness', (_name, mode) => {
    const series = mode.colours.map((colour) => ({ colour, ...lch(colour) }))
    for (const { colour, chroma } of series.slice(1)) {
      if (chroma > NEUTRAL_CHROMA) expect(chroma, `${colour} is too muted to show its hue`).toBeGreaterThanOrEqual(MIN_SERIES_CHROMA)
    }
    series.forEach((a, i) => {
      for (const b of series.slice(i + 1)) {
        const neutral = a.chroma <= NEUTRAL_CHROMA || b.chroma <= NEUTRAL_CHROMA
        if (!neutral && hueGap(a.hue, b.hue) >= NEAR_HUE_GAP) continue
        expect(Math.abs(a.lightness - b.lightness), `${a.colour} vs ${b.colour}`).toBeGreaterThanOrEqual(MIN_TONE_LIGHTNESS_GAP)
      }
    })
  })

  it.each(modes.map((mode) => [mode.name, mode] as const))('%s: every series reaches 3:1 on the paper', (_name, mode) => {
    for (const colour of mode.colours) expect(contrast(colour, mode.paper), `${colour}/${mode.paper}`).toBeGreaterThanOrEqual(MIN_PAPER_CONTRAST)
  })
})

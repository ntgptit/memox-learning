import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { printBarColour, printPieColour } from '../src/core/blocks/chart-geometry.ts'
import { darkBlock } from './support/palette.ts'

const pkgRoot = join(import.meta.dirname, '..')
const fileText = (rel: string) => readFileSync(join(pkgRoot, rel), 'utf8')
const palette = fileText('src/volumes/topik/topik-2-recipe/styles/palette.css')
const seriesPage = fileText('src/series/topik/styles/page.css')
const VOLUME = '[data-book="topik/topik-2-recipe"]'
const SERIES = '[data-book^="topik/"]'

function blockOf(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  return css.slice(start, css.indexOf('}', start))
}

function tokenOf(colour: string): string {
  const token = /^var\((--[\w-]+),/.exec(colour)?.[1]
  expect(token, colour).toBeDefined()
  return token!
}

function tokensRead(source: string, prefix: string): string[] {
  const tokens = [...source.matchAll(/var\((--[\w-]+)[,)]/g)].map((match) => match[1]!)
  return [...new Set(tokens.filter((token) => token.startsWith(prefix)))].sort()
}

/**
 * Core reads these tokens by a neutral name and the book sets them. The guard cannot follow a name built in a template
 * string, and a token nobody sets falls back silently (to the colour of the series, or to a light tone in dark mode).
 */
describe('tokens Core reads and the TOPIK book sets', () => {
  const volumeBlocks = [blockOf(palette, VOLUME), blockOf(palette, darkBlock(VOLUME))]

  it('sets every print tone a printed chart reads, in light and in dark', () => {
    const tones = [...[0, 1, 2, 3].map(printBarColour), ...[0, 1, 2, 3, 4, 5].map(printPieColour)].map(tokenOf)
    expect(new Set(tones).size).toBe(10)
    for (const block of volumeBlocks) {
      for (const token of tones) expect(block, token).toMatch(new RegExp(`${token}:\\s*#[0-9a-fA-F]{6};`))
    }
  })

  it('keeps the colour of the series as the fallback of a print tone', () => {
    expect(printBarColour(5)).toBe('var(--eb-chart-print-bar-2, var(--eb-chart-6))')
    expect(printPieColour(7)).toBe('var(--eb-chart-print-pie-2, var(--eb-chart-8))')
  })

  it('reads four bar tones and six pie tones in turn, each over the colour of its own series', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(printBarColour)).toEqual([
      'var(--eb-chart-print-bar-1, var(--eb-chart-1))',
      'var(--eb-chart-print-bar-2, var(--eb-chart-2))',
      'var(--eb-chart-print-bar-3, var(--eb-chart-3))',
      'var(--eb-chart-print-bar-4, var(--eb-chart-4))',
      'var(--eb-chart-print-bar-1, var(--eb-chart-5))',
      'var(--eb-chart-print-bar-2, var(--eb-chart-6))',
      'var(--eb-chart-print-bar-3, var(--eb-chart-7))',
      'var(--eb-chart-print-bar-4, var(--eb-chart-8))',
    ])
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(printPieColour)).toEqual([
      'var(--eb-chart-print-pie-1, var(--eb-chart-1))',
      'var(--eb-chart-print-pie-2, var(--eb-chart-2))',
      'var(--eb-chart-print-pie-3, var(--eb-chart-3))',
      'var(--eb-chart-print-pie-4, var(--eb-chart-4))',
      'var(--eb-chart-print-pie-5, var(--eb-chart-5))',
      'var(--eb-chart-print-pie-6, var(--eb-chart-6))',
      'var(--eb-chart-print-pie-1, var(--eb-chart-7))',
      'var(--eb-chart-print-pie-2, var(--eb-chart-8))',
      'var(--eb-chart-print-pie-3, var(--eb-chart-1))',
      'var(--eb-chart-print-pie-4, var(--eb-chart-2))',
      'var(--eb-chart-print-pie-5, var(--eb-chart-3))',
      'var(--eb-chart-print-pie-6, var(--eb-chart-4))',
    ])
  })

  it('sets every arrow colour the evidence overlay reads', () => {
    const arrows = tokensRead(fileText('src/core/study-guide/evidence-overlay.tsx'), '--eb-evidence-arrow')
    expect(arrows).toEqual(['--eb-evidence-arrow', '--eb-evidence-arrow-correct', '--eb-evidence-arrow-write'])
    const seriesRoot = blockOf(seriesPage, SERIES)
    for (const token of arrows) {
      const bySeries = seriesRoot.includes(`${token}:`)
      const byVolume = volumeBlocks.every((block) => block.includes(`${token}:`))
      expect(bySeries || byVolume, token).toBe(true)
    }
  })

  it('tones the caption badge of a chart by token, with no selector of its own on the class Core styles', () => {
    const seriesRoot = blockOf(seriesPage, SERIES)
    const badge = tokensRead(fileText('src/core/styles/primitives.css'), '--eb-chart-caption-badge-')
    expect(badge).toEqual(['--eb-chart-caption-badge-bg', '--eb-chart-caption-badge-ink'])
    for (const token of badge) expect(seriesRoot, token).toContain(`${token}:`)
    for (const file of ['page', 'recipe', 'exam', 'blocks']) {
      expect(fileText(`src/series/topik/styles/${file}.css`), file).not.toMatch(/\.eb-chart-caption-badge\b/)
    }
  })

  it('gives Core the sans font of the book by the neutral name', () => {
    expect(blockOf(seriesPage, SERIES)).toContain('--eb-font-sans: var(--tr-sans);')
    expect(tokensRead(fileText('src/core/styles/primitives.css'), '--eb-font-')).toContain('--eb-font-sans')
  })
})

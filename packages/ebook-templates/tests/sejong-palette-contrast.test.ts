import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { contrast, darkBlock, expectPaletteMeetsAa, readVolumePalette, tokensOf } from './support/palette.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const SEJONG_STYLES = resolve(HERE, '../src/series/sejong/styles')

const ROOT = '[data-ebook-root][data-book="sejong/1"]'
/** The series paints its title band with --eb-banner and draws no sub-part bar. */
const SEJONG_AA = { subbar: false } as const
const SECONDARY_ROOT = `${ROOT}[data-chapter-accent="secondary"]`

const SEJONG_LIGHT_PRINT_EXCEPTIONS = new Set<string>([
  'gray/paper',
  'opener-title/part2',
  'coral-ink/paper',
  'coral-ink/surface-soft',
  'coral-ink/form-mark',
  'coral-pill',
  'term-ink/paper',
  'phone-a',
  'part-disc-2',
  'part3',
  'review-num/paper',
  'banner-text/part2',
  'part2-num/paper',
  'part2-num/surface-soft',
  'choice-ink/choice-a',
  'choice-ink/choice-b',
])

function sjTokensOf(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)
  if (!match) throw new Error(`missing block ${selector}`)
  const out: Record<string, string> = {}
  for (const line of match[1]!.split('\n')) {
    const m = /^\s*(--(?:eb|sj)-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/.exec(line)
    if (m) out[m[1]!] = m[2]!.toLowerCase()
  }
  return out
}

describe('Sejong 1 palette WCAG AA contrast', () => {
  const css = readVolumePalette('sejong/1')
  const lightBase = tokensOf(css, ROOT)
  const darkBase = tokensOf(css, darkBlock(ROOT))
  const lightSecondary = tokensOf(css, SECONDARY_ROOT)
  const darkSecondary = tokensOf(css, darkBlock(SECONDARY_ROOT))

  it('meets WCAG AA across light/dark and primary/secondary --eb-* tokens', () => {
    expectPaletteMeetsAa({ name: 'sejong-1 light-primary', accent: 'primary', dark: false, tokens: lightBase }, SEJONG_AA)
    expectPaletteMeetsAa({ name: 'sejong-1 dark-primary', accent: 'primary', dark: true, tokens: darkBase }, SEJONG_AA)
    expectPaletteMeetsAa({
      name: 'sejong-1 light-secondary',
      accent: 'secondary',
      dark: false,
      tokens: { ...lightBase, ...lightSecondary },
    }, SEJONG_AA)
    expectPaletteMeetsAa({
      name: 'sejong-1 dark-secondary',
      accent: 'secondary',
      dark: true,
      tokens: { ...darkBase, ...lightSecondary, ...darkSecondary },
    }, SEJONG_AA)
  })

  it('meets WCAG AA across --sj-* pairs (with named print-fidelity exceptions in light mode only)', () => {
    const modes = [
      { name: 'light', tokens: sjTokensOf(css, ROOT) },
      { name: 'dark', tokens: sjTokensOf(css, darkBlock(ROOT)) },
    ] as const

    for (const { name, tokens } of modes) {
      const t = (key: string) => {
        const val = tokens[key]
        if (!val) throw new Error(`${name}: missing ${key}`)
        return val
      }

      const textPairs: ReadonlyArray<readonly [string, string, string]> = [
        ['--sj-part2-ink', '--sj-part2', 'part2'],
        ['--sj-opener-title-ink', '--sj-part2', 'opener-title/part2'],
        ['--sj-part3-ink', '--sj-part3', 'part3'],
        ['--sj-part-disc-ink', '--sj-part-disc', 'part-disc'],
        ['--sj-part-disc-ink', '--sj-part-disc-2', 'part-disc-2'],
        ['--sj-gray', '--eb-paper', 'gray/paper'],
        ['--eb-banner-text', '--sj-part2', 'banner-text/part2'],
        ['--sj-coral-ink', '--eb-paper', 'coral-ink/paper'],
        ['--sj-coral-ink', '--eb-surface-soft', 'coral-ink/surface-soft'],
        ['--eb-badge-ink', '--sj-coral-pill', 'coral-pill'],
        ['--sj-term-ink', '--eb-paper', 'term-ink/paper'],
        ['--eb-ink', '--sj-form-mark', 'ink/form-mark'],
        ['--sj-coral-ink', '--sj-form-mark', 'coral-ink/form-mark'],
        ['--eb-ink', '--sj-table-head', 'ink/table-head'],
        ['--eb-ink', '--sj-hatch', 'ink/hatch'],
        ['--eb-ink', '--sj-read-panel', 'ink/read-panel'],
        ['--eb-ink-muted', '--sj-read-panel', 'muted/read-panel'],
        ['--eb-ink', '--sj-choice-a', 'ink/choice-a'],
        ['--eb-ink', '--sj-choice-b', 'ink/choice-b'],
        ['--sj-choice-ink', '--sj-choice-a', 'choice-ink/choice-a'],
        ['--sj-choice-ink', '--sj-choice-b', 'choice-ink/choice-b'],
        ['--eb-banner-text', '--sj-phone-q', 'phone-q'],
        ['--sj-phone-a-ink', '--sj-phone-a', 'phone-a'],
        ['--eb-ink', '--sj-review-bg', 'ink/review-bg'],
        ['--eb-ink-muted', '--sj-review-bg', 'muted/review-bg'],
        ['--sj-review-num', '--eb-paper', 'review-num/paper'],
        ['--sj-check', '--eb-paper', 'check/paper'],
        ['--eb-ink', '--sj-bubble-bg', 'ink/bubble-bg'],
        ['--eb-ink-muted', '--sj-bubble-bg', 'muted/bubble-bg'],
        ['--sj-bubble-ink', '--eb-paper', 'bubble-ink/paper'],
        ['--eb-ink', '--sj-chip-blue-bg', 'ink/chip-blue-bg'],
        ['--eb-ink-muted', '--sj-chip-blue-bg', 'muted/chip-blue-bg'],
        ['--sj-part2-num', '--eb-paper', 'part2-num/paper'],
        ['--sj-part2-num', '--eb-surface-soft', 'part2-num/surface-soft'],
        ['--eb-badge-ink', '--eb-badge-bg', 'badge-ink/badge-bg'],
        ['--eb-ink', '--sj-attn-bg', 'ink/attn-bg'],
        ['--eb-ink', '--sj-gp-bg', 'ink/gp-bg'],
        ['--sj-map-pin-ink', '--sj-map-pin-bg', 'map-pin'],
      ]

      for (const [fg, bg, label] of textPairs) {
        if (name === 'light' && SEJONG_LIGHT_PRINT_EXCEPTIONS.has(label)) continue
        expect(contrast(t(fg), t(bg)), `${name} ${label} (${t(fg)} on ${t(bg)})`).toBeGreaterThanOrEqual(4.5)
      }

      const uiPairs: ReadonlyArray<readonly [string, string, string]> = [
        ['--sj-card-edge', '--eb-paper', 'card-edge/paper'],
        ['--sj-coral-ink', '--eb-paper', 'coral-border/paper'],
      ]
      for (const [fg, bg, label] of uiPairs) {
        expect(contrast(t(fg), t(bg)), `${name} UI ${label} (${t(fg)} on ${t(bg)})`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('computes choice button contrast from the actual tokens used in exercises.css for both themes and high-contrast mode', () => {
    const exercisesCss = readFileSync(resolve(SEJONG_STYLES, 'exercises.css'), 'utf8')
    const touchCss = readFileSync(resolve(SEJONG_STYLES, 'touch.css'), 'utf8')
    const fgMatches = [...exercisesCss.matchAll(/\[data-fill-choice\]\s+[^\n]*\.eb-choice-btn[^{]*\{[^}]*color:\s*var\((--(?:eb|sj)-[a-z0-9-]+)\)/g)]
    expect(fgMatches.length).toBeGreaterThanOrEqual(2)
    const fgToken = fgMatches[0]![1]!
    for (const m of fgMatches) expect(m[1]).toBe(fgToken)

    const light = sjTokensOf(css, ROOT)
    const dark = sjTokensOf(css, darkBlock(ROOT))

    expect(light[fgToken]).toBe('#939598')
    expect(contrast(dark[fgToken]!, dark['--sj-choice-a']!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(dark[fgToken]!, dark['--sj-choice-b']!)).toBeGreaterThanOrEqual(4.5)

    expect(touchCss).toMatch(/@media\s*\(prefers-contrast:\s*more\)\s*\{[^}]*--sj-choice-ink:\s*var\(--eb-ink\)/)
    expect(contrast(light['--eb-ink']!, light['--sj-choice-a']!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(light['--eb-ink']!, light['--sj-choice-b']!)).toBeGreaterThanOrEqual(4.5)
  })
})

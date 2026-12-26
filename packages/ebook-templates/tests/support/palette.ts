import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect } from 'vitest'

import { LIGHT_PAPER_EXCLUSION } from '../architecture-guard-css.ts'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

export type ChapterAccent = 'primary' | 'secondary' | 'tertiary'
export type PaletteAccent = ChapterAccent | 'quaternary'

function luminance(hex: string): number {
  const clean = hex.replace('#', '')
  const channels = [0, 2, 4].map((offset) => {
    const s = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
}

export function contrast(fg: string, bg: string): number {
  const l1 = luminance(fg)
  const l2 = luminance(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

/** The selector of a book root's dark block. */
export function darkBlock(root: string): string {
  return `.dark ${root}${LIGHT_PAPER_EXCLUSION}`
}

export function tokensOf(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)
  if (!match) throw new Error(`missing block ${selector}`)
  const out: Record<string, string> = {}
  for (const line of match[1]!.split('\n')) {
    const m = /^\s*(--[a-z][a-z0-9-]*):\s*(#[0-9a-fA-F]{6})\s*;/.exec(line)
    if (m) out[m[1]!] = m[2]!.toLowerCase()
  }
  return out
}

export function readVolumePalette(book: string): string {
  return readFileSync(join(pkgRoot, `src/volumes/${book}/styles/palette.css`), 'utf8')
}

export interface PaletteMode<A extends PaletteAccent = ChapterAccent> {
  name: string
  accent: A
  dark: boolean
  tokens: Record<string, string>
}

export function paletteModes(css: string, book: string): PaletteMode<ChapterAccent>[]
export function paletteModes<A extends PaletteAccent>(css: string, book: string, accents: readonly A[]): PaletteMode<A>[]
export function paletteModes(
  css: string,
  book: string,
  accents: readonly PaletteAccent[] = ['primary', 'secondary', 'tertiary'],
): PaletteMode<PaletteAccent>[] {
  const lightBase = tokensOf(css, `[data-book="${book}"]`)
  const darkBase = tokensOf(css, darkBlock(`[data-book="${book}"]`))
  return accents.flatMap((accent) => {
    const light = accent === 'primary' ? {} : tokensOf(css, `[data-book="${book}"][data-chapter-accent="${accent}"]`)
    const dark = accent === 'primary' ? {} : tokensOf(css, darkBlock(`[data-book="${book}"][data-chapter-accent="${accent}"]`))
    return [
      { name: `light-${accent}`, accent, dark: false, tokens: { ...lightBase, ...light } },
      { name: `dark-${accent}`, accent, dark: true, tokens: { ...darkBase, ...light, ...dark } },
    ]
  })
}

export interface PaletteAaOptions {
  /** The token that paints the band --eb-banner-text is printed on, for a series that does not paint it with --eb-banner. */
  readonly band?: string
  /** False for a series that draws no sub-part bar, and so sets neither --eb-subbar nor --eb-subbar-ink. */
  readonly subbar?: boolean
}

export function expectPaletteMeetsAa<A extends PaletteAccent>({ name, tokens }: PaletteMode<A>, { band = '--eb-banner', subbar = true }: PaletteAaOptions = {}): void {
  const t = (key: string) => {
    const value = tokens[key]
    if (!value) throw new Error(`${name}: missing ${key}`)
    return value
  }
  expect(contrast(t('--eb-banner-text'), t(band)), `${name} banner`).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t('--eb-badge-ink'), t('--eb-badge-bg')), `${name} badge`).toBeGreaterThanOrEqual(4.5)
  if (subbar) expect(contrast(t('--eb-subbar-ink'), t('--eb-subbar')), `${name} subbar`).toBeGreaterThanOrEqual(4.5)
  for (const bg of ['--eb-paper', '--eb-surface-soft', '--eb-accent-soft']) {
    expect(contrast(t('--eb-ink'), t(bg)), `${name} ink/${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t('--eb-ink-muted'), t(bg)), `${name} muted/${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t('--eb-ink-accent'), t(bg)), `${name} accent-ink/${bg}`).toBeGreaterThanOrEqual(4.5)
  }
  expect(contrast(t('--eb-ink'), t('--eb-memo-bg')), `${name} ink/memo`).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t('--eb-accent'), t('--eb-paper')), `${name} accent/paper`).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t('--eb-field-edge'), t('--eb-paper')), `${name} field-edge`).toBeGreaterThanOrEqual(3)
}

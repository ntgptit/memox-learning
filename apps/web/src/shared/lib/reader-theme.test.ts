import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { isReaderTheme, READER_PALETTE_THEMES, READER_THEMES, readerThemeProps } from './reader-theme'

const css = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8')

describe('reader theme', () => {
  it('leaves the page to the app when the reader follows it', () => {
    expect(readerThemeProps('auto')).toEqual({})
  })

  it('names the palette and the light or dark scheme it belongs to, so an app of the other tone cannot leak in', () => {
    expect(readerThemeProps('paper')).toEqual({ 'data-reader-theme': 'paper', className: 'scheme-paper' })
    expect(readerThemeProps('sepia')).toEqual({ 'data-reader-theme': 'sepia', className: 'scheme-sepia' })
    expect(readerThemeProps('sage')).toEqual({ 'data-reader-theme': 'sage', className: 'scheme-paper' })
    expect(readerThemeProps('night')).toEqual({ 'data-reader-theme': 'night', className: 'dark' })
    expect(readerThemeProps('amoled')).toEqual({ 'data-reader-theme': 'amoled', className: 'dark' })
  })

  it.each(READER_PALETTE_THEMES)('gives %s a scheme of the same tone as its palette in index.css, declared before it', (theme) => {
    const start = css.indexOf(`\n[data-reader-theme='${theme}'] {`)
    expect(start).toBeGreaterThan(0)
    const tone = /color-scheme:\s*(light|dark);/.exec(css.slice(start, css.indexOf('}', start)))?.[1]
    const scheme = readerThemeProps(theme).className
    expect(scheme === 'dark' ? 'dark' : 'light').toBe(tone)
    expect(css.lastIndexOf(`\n.${scheme} {`)).toBeGreaterThan(0)
    expect(css.lastIndexOf(`\n.${scheme} {`)).toBeLessThan(start)
  })

  it('accepts only the themes it knows', () => {
    expect(READER_THEMES.every(isReaderTheme)).toBe(true)
    expect(['default', 'neon', '', null, 3].some(isReaderTheme)).toBe(false)
  })
})

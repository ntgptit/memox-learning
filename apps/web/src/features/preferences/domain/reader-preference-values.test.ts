import { describe, expect, it } from 'vitest'

import { readerSurfaceOf, savedReaderTheme } from './reader-preference-values'

describe('the reader theme of an account', () => {
  it('is the palette chosen in any reader', () => {
    expect(savedReaderTheme('auto', 'default')).toBe('auto')
    expect(savedReaderTheme('night', 'default')).toBe('night')
    expect(savedReaderTheme('sage', 'sepia')).toBe('sage')
  })

  it('keeps the warm paper an ebook saved before it had the other palettes', () => {
    expect(savedReaderTheme('auto', 'sepia')).toBe('sepia')
  })

  it('writes a surface that reads back as the same theme', () => {
    for (const theme of ['auto', 'paper', 'sepia', 'sage', 'night', 'amoled'] as const) {
      expect(savedReaderTheme(theme, readerSurfaceOf(theme))).toBe(theme)
    }
  })
})

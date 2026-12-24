// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'

import { APPEARANCE_CACHE_KEY, readAppearanceCache, writeAppearanceCache } from './appearance-cache'
import { DEFAULT_TEXT_SIZE } from './text-size'

describe('appearance cache', () => {
  beforeEach(() => window.localStorage.clear())

  it('round-trips a written preference', () => {
    writeAppearanceCache({ theme: 'dark', appTheme: 'studybloom-terracotta', locale: 'en', textSize: 'lg' })
    expect(readAppearanceCache()).toEqual({ theme: 'dark', appTheme: 'studybloom-terracotta', locale: 'en', textSize: 'lg' })
  })

  it('keeps Korean as the cached interface language', () => {
    writeAppearanceCache({ theme: 'light', appTheme: 'studybloom-bloom', locale: 'ko', textSize: 'md' })
    expect(readAppearanceCache()?.locale).toBe('ko')
  })

  it('falls back to the default app theme when an unknown value is cached', () => {
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify({ theme: 'light', appTheme: 'unknown', locale: 'vi', textSize: 'md' }))
    expect(readAppearanceCache()?.appTheme).toBe('studybloom-bloom')
  })

  it('falls back to the default text size for a value this version does not know', () => {
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify({ theme: 'light', locale: 'vi', textSize: 'huge' }))
    expect(readAppearanceCache()?.textSize).toBe(DEFAULT_TEXT_SIZE)
  })

  it('reads a copy without a text size or app theme with the defaults', () => {
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify({ theme: 'light', locale: 'vi' }))
    expect(readAppearanceCache()).toEqual({ theme: 'light', appTheme: 'studybloom-bloom', locale: 'vi', textSize: DEFAULT_TEXT_SIZE })
  })

  it('reads the extra large of an older version as large', () => {
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify({ theme: 'light', locale: 'vi', textSize: 'xl' }))
    expect(readAppearanceCache()?.textSize).toBe('lg')
  })

  it('keeps the text size of a copy written when it sat in the colour presets', () => {
    const older = { theme: 'light', locale: 'vi', palette: { baseColor: 'stone', themeColor: 'blue', font: 'geist', textSize: 'sm' } }
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(older))
    expect(readAppearanceCache()).toEqual({ theme: 'light', appTheme: 'studybloom-bloom', locale: 'vi', textSize: 'sm' })
  })

  it('returns null when nothing is stored', () => {
    expect(readAppearanceCache()).toBeNull()
  })

  it.each([
    ['not json', '{oops'],
    ['wrong theme', JSON.stringify({ theme: 'blue', locale: 'vi' })],
    ['wrong locale', JSON.stringify({ theme: 'dark', locale: 'fr' })],
    ['not an object', '42'],
  ])('ignores a malformed entry (%s)', (_name, raw) => {
    window.localStorage.setItem(APPEARANCE_CACHE_KEY, raw)
    expect(readAppearanceCache()).toBeNull()
  })

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage
    expect(readAppearanceCache(broken)).toBeNull()
    expect(() => writeAppearanceCache({ theme: 'light', locale: 'vi', textSize: DEFAULT_TEXT_SIZE }, broken)).not.toThrow()
  })
})

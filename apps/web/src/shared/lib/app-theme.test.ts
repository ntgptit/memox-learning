import { describe, expect, it } from 'vitest'

import { APP_THEMES, DEFAULT_APP_THEME, isAppTheme } from './app-theme'

describe('app-theme', () => {
  it('validates curated app theme slugs and rejects unknown or non-string values', () => {
    expect(isAppTheme('studybloom-bloom')).toBe(true)
    expect(isAppTheme('studybloom-ink')).toBe(true)
    expect(isAppTheme('studybloom-terracotta')).toBe(true)
    expect(isAppTheme('neutral')).toBe(false)
    expect(isAppTheme('legacy-green')).toBe(false)
    expect(isAppTheme(null)).toBe(false)
    expect(isAppTheme(42)).toBe(false)
  })

  it('defaults to Tím', () => {
    expect(DEFAULT_APP_THEME).toBe('studybloom-bloom')
    expect(APP_THEMES).toContain(DEFAULT_APP_THEME)
  })
})

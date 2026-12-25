// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { APPEARANCE_CACHE_KEY, readAppearanceCache } from '@/shared/lib/appearance-cache'

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../index.html'), 'utf8')

function firstPaint(cached: unknown) {
  window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(cached))
  const script = new DOMParser().parseFromString(html, 'text/html').head.querySelector('script:not([src])')
  window.eval(script!.textContent!)
}

describe('the text size of the first paint (index.html)', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false })))
  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-text-size')
  })

  it.each([
    ['small', { theme: 'light', locale: 'vi', textSize: 'sm' }],
    ['large', { theme: 'light', locale: 'vi', textSize: 'lg' }],
    ['the extra large saved before', { theme: 'light', locale: 'vi', textSize: 'xl' }],
    ['the extra large of the older colour presets', { theme: 'light', locale: 'vi', palette: { textSize: 'xl' } }],
  ])('is the one the app settles on: %s', (_name, cached) => {
    firstPaint(cached)
    expect(document.documentElement.dataset.textSize).toBe(readAppearanceCache()?.textSize)
  })

  it('is large for a learner who had chosen extra large', () => {
    firstPaint({ theme: 'light', locale: 'vi', textSize: 'xl' })
    expect(document.documentElement.dataset.textSize).toBe('lg')
  })
})

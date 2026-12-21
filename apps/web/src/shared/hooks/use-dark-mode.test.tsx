import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { applyDarkClass, useAppearanceStore, type ThemePreference } from '@/shared/stores/appearance-store'

import { useDarkMode } from './use-dark-mode'

function stubSystemScheme(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: dark && query.includes('dark'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  useAppearanceStore.setState({ theme: 'system' })
  document.documentElement.classList.remove('dark')
  document.documentElement.removeAttribute('data-theme')
})

describe('useDarkMode', () => {
  it.each<[ThemePreference, boolean, boolean]>([
    ['light', true, false],
    ['dark', false, true],
    ['system', true, true],
    ['system', false, false],
  ])('preference %s with a dark OS = %s is dark = %s', (theme, systemDark, expected) => {
    stubSystemScheme(systemDark)
    useAppearanceStore.setState({ theme })
    expect(renderHook(() => useDarkMode()).result.current).toBe(expected)
  })
})

describe('applyDarkClass', () => {
  it('applyDarkClass sets `.dark` and `data-theme` together', () => {
    stubSystemScheme(false)
    applyDarkClass('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    applyDarkClass('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})

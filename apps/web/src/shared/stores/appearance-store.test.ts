import { describe, expect, it } from 'vitest'

import { resolveDarkMode } from './appearance-store'

describe('resolveDarkMode', () => {
  it('follows the OS when the preference is system', () => {
    expect(resolveDarkMode('system', true)).toBe(true)
    expect(resolveDarkMode('system', false)).toBe(false)
  })

  it('lets an explicit preference override the OS', () => {
    expect(resolveDarkMode('light', true)).toBe(false)
    expect(resolveDarkMode('dark', false)).toBe(true)
  })
})

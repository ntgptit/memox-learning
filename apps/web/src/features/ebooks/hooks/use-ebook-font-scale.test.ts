// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { DEFAULT_EBOOK_FONT_SCALE, EBOOK_FONT_SCALES, useEbookFontScale } from './use-ebook-font-scale'

describe('useEbookFontScale', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('steps larger, smaller, clamps at bounds, persists to localStorage, and resets to default', () => {
    const { result } = renderHook(() => useEbookFontScale())
    expect(result.current.scale).toBe(DEFAULT_EBOOK_FONT_SCALE)
    expect(result.current.scalePercent).toBe(100)
    expect(result.current.isDefault).toBe(true)
    expect(result.current.canSmaller).toBe(true)
    expect(result.current.canLarger).toBe(true)

    act(() => {
      result.current.onLarger()
    })
    expect(result.current.scale).toBe(1.1)
    expect(result.current.scalePercent).toBe(110)
    expect(result.current.isDefault).toBe(false)

    const { result: reloaded } = renderHook(() => useEbookFontScale())
    expect(reloaded.current.scale).toBe(1.1)

    act(() => {
      for (let i = 0; i < 10; i += 1) result.current.onLarger()
    })
    expect(result.current.scale).toBe(EBOOK_FONT_SCALES[EBOOK_FONT_SCALES.length - 1])
    expect(result.current.canLarger).toBe(false)

    act(() => {
      for (let i = 0; i < 10; i += 1) result.current.onSmaller()
    })
    expect(result.current.scale).toBe(EBOOK_FONT_SCALES[0])
    expect(result.current.canSmaller).toBe(false)

    act(() => {
      result.current.onReset()
    })
    expect(result.current.scale).toBe(DEFAULT_EBOOK_FONT_SCALE)
    expect(result.current.isDefault).toBe(true)
  })

  it('falls back to the default scale when the stored value is blank', () => {
    for (const blank of ['', '   ']) {
      window.localStorage.setItem('memox:ebook-font-scale:v1', blank)
      const { result } = renderHook(() => useEbookFontScale())
      expect(result.current.scalePercent).toBe(100)
    }
  })
})

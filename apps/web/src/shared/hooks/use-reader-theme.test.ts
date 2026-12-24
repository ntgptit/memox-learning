// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ReaderTheme } from '@/shared/lib/reader-theme'

import { READER_THEME_STORAGE_KEY, resetReaderThemeMemory, useReaderTheme } from './use-reader-theme'

describe('useReaderTheme', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetReaderThemeMemory()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('follows the app until a palette is chosen', () => {
    const { result } = renderHook(() => useReaderTheme())
    expect(result.current.theme).toBe('auto')
  })

  it('restores the palette saved on this device', () => {
    window.localStorage.setItem(READER_THEME_STORAGE_KEY, 'sepia')
    const { result } = renderHook(() => useReaderTheme())
    expect(result.current.theme).toBe('sepia')
  })

  it('ignores a stored value it does not know, like the one an older version wrote for no palette', () => {
    window.localStorage.setItem(READER_THEME_STORAGE_KEY, 'default')
    expect(renderHook(() => useReaderTheme()).result.current.theme).toBe('auto')
  })

  it('switches, remembers on the device, and tells every reader open at once', () => {
    const first = renderHook(() => useReaderTheme())
    const second = renderHook(() => useReaderTheme())
    act(() => first.result.current.setTheme('sepia'))
    expect(first.result.current.theme).toBe('sepia')
    expect(second.result.current.theme).toBe('sepia')
    expect(window.localStorage.getItem(READER_THEME_STORAGE_KEY)).toBe('sepia')
    act(() => second.result.current.setTheme('auto'))
    expect(first.result.current.theme).toBe('auto')
  })

  it('saves the choice to the synced preference too', () => {
    const save = vi.fn()
    const { result } = renderHook(() => useReaderTheme({ stored: 'auto', save }))
    act(() => result.current.setTheme('sepia'))
    expect(save).toHaveBeenCalledWith('sepia', expect.any(Function))
  })

  it('follows the synced preference from another device, but not an old value while its own save is on the way', () => {
    const save = vi.fn()
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderTheme | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: undefined as ReaderTheme | undefined } })
    rerender({ stored: 'sepia' })
    expect(result.current.theme).toBe('sepia')
    act(() => result.current.setTheme('auto'))
    rerender({ stored: 'sepia' })
    expect(result.current.theme).toBe('auto')
    rerender({ stored: 'auto' })
    rerender({ stored: 'sepia' })
    expect(result.current.theme).toBe('sepia')
  })

  it('follows the synced preference again after its own save failed through the callback', () => {
    const save = vi.fn((_theme: ReaderTheme, onFailed: () => void) => onFailed())
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderTheme | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'auto' as ReaderTheme | undefined } })
    act(() => result.current.setTheme('sepia'))
    expect(result.current.theme).toBe('sepia')
    rerender({ stored: 'sepia' })
    rerender({ stored: 'auto' })
    expect(result.current.theme).toBe('auto')
  })

  it('follows the synced preference again after its save promise was rejected', async () => {
    const save = vi.fn(() => Promise.reject(new Error('offline')))
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderTheme | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'auto' as ReaderTheme | undefined } })
    await act(async () => {
      result.current.setTheme('sepia')
      await Promise.resolve()
    })
    rerender({ stored: 'sepia' })
    expect(result.current.theme).toBe('sepia')
    rerender({ stored: 'auto' })
    expect(result.current.theme).toBe('auto')
  })

  it('clears its pending save and rethrows when the save throws', () => {
    const save = vi.fn(() => {
      throw new Error('broken')
    })
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderTheme | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'auto' as ReaderTheme | undefined } })
    expect(() => act(() => result.current.setTheme('sepia'))).toThrow('broken')
    rerender({ stored: 'sepia' })
    rerender({ stored: 'auto' })
    expect(result.current.theme).toBe('auto')
  })

  it('keeps waiting for its own value while a later save is still on the way after an earlier one failed', () => {
    const failures: Array<() => void> = []
    const save = vi.fn((_theme: ReaderTheme, onFailed: () => void) => {
      failures.push(onFailed)
    })
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderTheme | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'auto' as ReaderTheme | undefined } })
    act(() => result.current.setTheme('sepia'))
    act(() => result.current.setTheme('auto'))
    act(() => failures[0]?.())
    rerender({ stored: 'sepia' })
    expect(result.current.theme).toBe('auto')
  })

  it('follows a change made in another tab', () => {
    const { result } = renderHook(() => useReaderTheme())
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: READER_THEME_STORAGE_KEY, newValue: 'sepia' }))
    })
    expect(result.current.theme).toBe('sepia')
  })

  it('still switches when the storage refuses to write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const { result } = renderHook(() => useReaderTheme())
    act(() => result.current.setTheme('sepia'))
    expect(result.current.theme).toBe('sepia')
  })
})

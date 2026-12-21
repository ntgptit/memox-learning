// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { READER_SURFACE_STORAGE_KEY, resetReaderSurfaceMemory, useReaderTheme, type ReaderSurface } from './use-reader-theme'

describe('useReaderTheme', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetReaderSurfaceMemory()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts on the default surface with no scheme class', () => {
    const { result } = renderHook(() => useReaderTheme())
    expect(result.current).toMatchObject({ surface: 'default', isSepia: false, schemeClass: undefined })
  })

  it('restores the surface saved on this device', () => {
    window.localStorage.setItem(READER_SURFACE_STORAGE_KEY, 'sepia')
    const { result } = renderHook(() => useReaderTheme())
    expect(result.current).toMatchObject({ surface: 'sepia', isSepia: true, schemeClass: 'scheme-sepia' })
  })

  it('ignores a stored value it does not know', () => {
    window.localStorage.setItem(READER_SURFACE_STORAGE_KEY, 'neon')
    expect(renderHook(() => useReaderTheme()).result.current.surface).toBe('default')
  })

  it('switches, remembers on the device, and tells every reader open at once', () => {
    const first = renderHook(() => useReaderTheme())
    const second = renderHook(() => useReaderTheme())
    act(() => first.result.current.toggleSepia())
    expect(first.result.current.surface).toBe('sepia')
    expect(second.result.current.surface).toBe('sepia')
    expect(window.localStorage.getItem(READER_SURFACE_STORAGE_KEY)).toBe('sepia')
    act(() => second.result.current.setSurface('default'))
    expect(first.result.current.isSepia).toBe(false)
  })

  it('saves the choice to the synced preference too', () => {
    const save = vi.fn()
    const { result } = renderHook(() => useReaderTheme({ stored: 'default', save }))
    act(() => result.current.setSurface('sepia'))
    expect(save).toHaveBeenCalledWith('sepia', expect.any(Function))
  })

  it('follows the synced preference from another device, but not an old value while its own save is on the way', () => {
    const save = vi.fn()
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderSurface | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: undefined as ReaderSurface | undefined } })
    rerender({ stored: 'sepia' })
    expect(result.current.surface).toBe('sepia')
    act(() => result.current.setSurface('default'))
    rerender({ stored: 'sepia' })
    expect(result.current.surface).toBe('default')
    rerender({ stored: 'default' })
    rerender({ stored: 'sepia' })
    expect(result.current.surface).toBe('sepia')
  })

  it('follows the synced preference again after its own save failed through the callback', () => {
    const save = vi.fn((_surface: ReaderSurface, onFailed: () => void) => onFailed())
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderSurface | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'default' as ReaderSurface | undefined } })
    act(() => result.current.setSurface('sepia'))
    expect(result.current.surface).toBe('sepia')
    rerender({ stored: 'sepia' })
    rerender({ stored: 'default' })
    expect(result.current.surface).toBe('default')
  })

  it('follows the synced preference again after its save promise was rejected', async () => {
    const save = vi.fn(() => Promise.reject(new Error('offline')))
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderSurface | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'default' as ReaderSurface | undefined } })
    await act(async () => {
      result.current.setSurface('sepia')
      await Promise.resolve()
    })
    rerender({ stored: 'sepia' })
    expect(result.current.surface).toBe('sepia')
    rerender({ stored: 'default' })
    expect(result.current.surface).toBe('default')
  })

  it('clears its pending save and rethrows when the save throws', () => {
    const save = vi.fn(() => {
      throw new Error('broken')
    })
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderSurface | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'default' as ReaderSurface | undefined } })
    expect(() => act(() => result.current.setSurface('sepia'))).toThrow('broken')
    rerender({ stored: 'sepia' })
    rerender({ stored: 'default' })
    expect(result.current.surface).toBe('default')
  })

  it('keeps waiting for its own value while a later save is still on the way after an earlier one failed', () => {
    const failures: Array<() => void> = []
    const save = vi.fn((_surface: ReaderSurface, onFailed: () => void) => {
      failures.push(onFailed)
    })
    const { result, rerender } = renderHook(({ stored }: { stored: ReaderSurface | undefined }) => useReaderTheme({ stored, save }), { initialProps: { stored: 'default' as ReaderSurface | undefined } })
    act(() => result.current.setSurface('sepia'))
    act(() => result.current.setSurface('default'))
    act(() => failures[0]?.())
    rerender({ stored: 'sepia' })
    expect(result.current.surface).toBe('default')
  })

  it('follows a change made in another tab', () => {
    const { result } = renderHook(() => useReaderTheme())
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: READER_SURFACE_STORAGE_KEY, newValue: 'sepia' }))
    })
    expect(result.current.surface).toBe('sepia')
  })

  it('still switches when the storage refuses to write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const { result } = renderHook(() => useReaderTheme())
    act(() => result.current.toggleSepia())
    expect(result.current.surface).toBe('sepia')
  })
})

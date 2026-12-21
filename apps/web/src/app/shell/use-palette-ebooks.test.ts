// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearPaletteEbooksCache, PALETTE_EBOOKS_TTL_MS, readCachedPaletteEbooks, usePaletteEbooksState } from './use-palette-ebooks'

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1' } } } }),
}))

const ITEM = { id: 'eb-1', title: 'Sơ cấp 1', level: null, seriesTitle: 'Tiếng Hàn tổng hợp', chapterCount: 2 }

function store(entry: unknown): void {
  window.localStorage.setItem('sb.palette.ebooks.v2', JSON.stringify(entry))
}

afterEach(() => {
  vi.useRealTimers()
  clearPaletteEbooksCache()
  window.localStorage.clear()
})

describe('palette ebook cache', () => {
  it('returns cached titles only for the same signed-in user within the TTL', () => {
    const now = 1_000_000
    store({ userId: 'learner-1', savedAt: now - 1000, items: [ITEM] })
    expect(readCachedPaletteEbooks('learner-1', now)).toEqual([ITEM])
    clearPaletteEbooksCache()
    store({ userId: 'learner-1', savedAt: now - 1000, items: [ITEM] })
    expect(readCachedPaletteEbooks('learner-2', now)).toEqual([])
    expect(readCachedPaletteEbooks(null, now)).toEqual([])
  })

  it('expires the cache after the TTL and ignores the legacy unscoped key', () => {
    const now = 1_000_000
    store({ userId: 'learner-1', savedAt: now - PALETTE_EBOOKS_TTL_MS, items: [ITEM] })
    expect(readCachedPaletteEbooks('learner-1', now)).toEqual([])
    window.localStorage.clear()
    window.localStorage.setItem('sb.palette.ebooks.v1', JSON.stringify([ITEM]))
    expect(readCachedPaletteEbooks('learner-1', now)).toEqual([])
  })

  it('clears both the memory and the stored copy', () => {
    const now = 1_000_000
    store({ userId: 'learner-1', savedAt: now, items: [ITEM] })
    expect(readCachedPaletteEbooks('learner-1', now)).toEqual([ITEM])
    clearPaletteEbooksCache()
    expect(window.localStorage.getItem('sb.palette.ebooks.v2')).toBeNull()
    expect(readCachedPaletteEbooks('learner-1', now)).toEqual([])
  })

  it('expires the synced titles with the same TTL as the cache when the palette reopens after 300_001 ms', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    const { result, rerender } = renderHook(() => usePaletteEbooksState())
    act(() => {
      result.current.sync([ITEM])
    })
    expect(result.current.ebooks).toEqual([ITEM])
    vi.setSystemTime(1_000_000 + 300_001)
    rerender()
    expect(readCachedPaletteEbooks('learner-1')).toEqual([])
    expect(result.current.ebooks).toEqual([])
  })
})

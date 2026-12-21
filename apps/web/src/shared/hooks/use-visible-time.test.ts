// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useVisibleTime } from './use-visible-time'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useVisibleTime', () => {
  afterEach(() => setVisibility('visible'))

  it('reports one segment per visible stretch, skips hidden time, and closes the last on unmount', () => {
    let clock = 1_000
    const onSegment = vi.fn()
    const { unmount } = renderHook(() => useVisibleTime(onSegment, { enabled: true, now: () => clock }))

    clock = 4_000
    act(() => setVisibility('hidden'))
    expect(onSegment).toHaveBeenCalledWith(3_000, new Date(4_000))

    clock = 60_000
    act(() => setVisibility('visible'))
    clock = 61_500
    unmount()
    expect(onSegment).toHaveBeenCalledTimes(2)
    expect(onSegment).toHaveBeenLastCalledWith(1_500, new Date(61_500))
  })

  it('counts nothing while disabled, and starts when enabled', () => {
    let clock = 0
    const onSegment = vi.fn()
    const { rerender, unmount } = renderHook(({ enabled }) => useVisibleTime(onSegment, { enabled, now: () => clock }), { initialProps: { enabled: false } })
    clock = 5_000
    rerender({ enabled: true })
    clock = 7_000
    rerender({ enabled: false })
    expect(onSegment).toHaveBeenCalledExactlyOnceWith(2_000, new Date(7_000))
    clock = 9_000
    unmount()
    expect(onSegment).toHaveBeenCalledOnce()
  })
})

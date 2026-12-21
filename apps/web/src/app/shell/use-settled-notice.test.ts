// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SyncStatus } from '@/shared/ui/app/sync-status'

import { NOTICE_SETTLE_MS, useSettledNotice } from './use-settled-notice'

describe('useSettledNotice', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('reports an offline status only after it lasts five seconds', () => {
    const { result } = renderHook(({ status }) => useSettledNotice(status), { initialProps: { status: 'offline' as SyncStatus | undefined } })
    expect(result.current).toBeUndefined()
    act(() => vi.advanceTimersByTime(NOTICE_SETTLE_MS - 1))
    expect(result.current).toBeUndefined()
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe('offline')
  })

  it('lets blips go: a short offline, then synced, then offline again starts a new wait', () => {
    const { result, rerender } = renderHook(({ status }) => useSettledNotice(status), { initialProps: { status: 'offline' as SyncStatus | undefined } })
    act(() => vi.advanceTimersByTime(3000))
    rerender({ status: 'synced' })
    rerender({ status: 'offline' })
    act(() => vi.advanceTimersByTime(3000))
    expect(result.current).toBeUndefined()
  })

  it('never reports a calm status', () => {
    const { result } = renderHook(() => useSettledNotice('syncing'))
    act(() => vi.advanceTimersByTime(NOTICE_SETTLE_MS * 2))
    expect(result.current).toBeUndefined()
  })
})

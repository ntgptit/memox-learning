// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_TOAST_MS, resetToasts, useToast, useToasts } from './use-toast'

beforeEach(() => {
  vi.useFakeTimers()
  resetToasts()
})

afterEach(() => {
  resetToasts()
  vi.useRealTimers()
})

describe('useToast', () => {
  it('queues a toast and hides it after the default time', () => {
    const { result } = renderHook(() => ({ toast: useToast(), list: useToasts() }))
    act(() => void result.current.toast.add({ title: 'Đã lưu', type: 'success' }))
    expect(result.current.list.map((toast) => toast.title)).toEqual(['Đã lưu'])
    act(() => vi.advanceTimersByTime(DEFAULT_TOAST_MS))
    expect(result.current.list).toEqual([])
  })

  it('keeps an error and a timeout of 0 until closed, and runs onClose once', () => {
    const onClose = vi.fn()
    const { result } = renderHook(() => ({ toast: useToast(), list: useToasts() }))
    act(() => {
      result.current.toast.add({ id: 'e', title: 'Lỗi', type: 'error', onClose })
      result.current.toast.add({ id: 'k', title: 'Giữ', timeout: 0 })
    })
    act(() => vi.advanceTimersByTime(DEFAULT_TOAST_MS * 10))
    expect(result.current.list.map((toast) => toast.id)).toEqual(['e', 'k'])
    act(() => result.current.toast.close('e'))
    act(() => result.current.toast.close('e'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(result.current.list.map((toast) => toast.id)).toEqual(['k'])
  })

  it('replaces a toast added again with the same id', () => {
    const { result } = renderHook(() => ({ toast: useToast(), list: useToasts() }))
    act(() => {
      result.current.toast.add({ id: 'sync', title: 'Đang đồng bộ' })
      result.current.toast.add({ id: 'sync', title: 'Đã đồng bộ' })
    })
    expect(result.current.list.map((toast) => toast.title)).toEqual(['Đã đồng bộ'])
  })

  it('returns the same object on every render', () => {
    const { result, rerender } = renderHook(() => useToast())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })
})

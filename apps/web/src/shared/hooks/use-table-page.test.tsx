import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Logger } from '@/shared/logging/logger'
import type { TableState } from '@/shared/lib/table-state'

import { useTablePage } from './use-table-page'

const log: Logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const state = (page: number): TableState => ({ search: '', filters: {}, sort: { key: 'created', dir: 'desc' }, page, size: 20 })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

describe('useTablePage', () => {
  it('is loading, then ready with the rows and the total of the whole result', async () => {
    const read = vi.fn().mockResolvedValue({ rows: ['a', 'b'], total: 40 })
    const first = state(1)
    const { result } = renderHook(() => useTablePage(read, first, 0, log))
    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', rows: ['a', 'b'], total: 40, refreshing: false }))
    expect(read).toHaveBeenCalledWith(first)
  })

  it('keeps the previous rows (refreshing) while the next page is read', async () => {
    const next = deferred<{ rows: string[]; total: number }>()
    const read = vi.fn().mockResolvedValueOnce({ rows: ['a'], total: 40 }).mockReturnValueOnce(next.promise)
    const one = state(1)
    const two = state(2)
    const { result, rerender } = renderHook(({ current }) => useTablePage(read, current, 0, log), { initialProps: { current: one } })
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', rows: ['a'] }))
    rerender({ current: two })
    expect(result.current).toMatchObject({ status: 'ready', rows: ['a'], refreshing: true })
    await act(async () => next.resolve({ rows: ['b'], total: 40 }))
    expect(result.current).toEqual({ status: 'ready', rows: ['b'], total: 40, refreshing: false })
  })

  it('drops a read that finishes after the table moved on', async () => {
    const slow = deferred<{ rows: string[]; total: number }>()
    const read = vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValueOnce({ rows: ['second'], total: 1 })
    const { result, rerender } = renderHook(({ current }) => useTablePage(read, current, 0, log), { initialProps: { current: state(1) } })
    rerender({ current: state(2) })
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', rows: ['second'] }))
    await act(async () => slow.resolve({ rows: ['stale'], total: 9 }))
    expect(result.current).toMatchObject({ status: 'ready', rows: ['second'] })
  })

  it('says error (and logs) when the read fails, and reads again when reloadKey changes', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ rows: ['a'], total: 1 })
    const fixed = state(1)
    const { result, rerender } = renderHook(({ reload }) => useTablePage(read, fixed, reload, log), { initialProps: { reload: 0 } })
    await waitFor(() => expect(result.current).toEqual({ status: 'error' }))
    expect(log.warn).toHaveBeenCalled()
    rerender({ reload: 1 })
    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', rows: ['a'] }))
  })
})

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { createLogger } from '@/shared/logging/logger'

import { usePagedList } from './use-paged-list'

const log = createLogger('paged-list-test')

describe('usePagedList', () => {
  it('reads the first page again on reload, after a failed read (the user presses Thử lại)', async () => {
    const read = vi.fn<(offset: number) => Promise<{ id: number }[]>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([{ id: 1 }])
    const { result } = renderHook(() => usePagedList(read, 20, log))
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    expect(read).toHaveBeenCalledTimes(1)

    act(() => result.current.reload())
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', rows: [{ id: 1 }], hasMore: false, loadingMore: false }))
    expect(read).toHaveBeenLastCalledWith(0)
    expect(read).toHaveBeenCalledTimes(2)
  })
})

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const client = vi.hoisted(() => ({ current: {} as object | null }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client.current }))

import { useServerRead } from './use-server-read'

describe('useServerRead', () => {
  beforeEach(() => {
    client.current = {}
  })

  it('reads once on mount and holds the value', async () => {
    const read = vi.fn().mockResolvedValue(['a'])
    const { result } = renderHook(() => useServerRead(read, 'the list'))
    expect(result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', value: ['a'] }))
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('reads nothing while it is not enabled, and once it is turned on', async () => {
    const read = vi.fn().mockResolvedValue(['a'])
    const { result, rerender } = renderHook(({ enabled }) => useServerRead(read, 'the list', enabled), { initialProps: { enabled: false } })
    await Promise.resolve()
    expect(read).not.toHaveBeenCalled()
    expect(result.current.state).toEqual({ status: 'loading' })
    rerender({ enabled: true })
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', value: ['a'] }))
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('is an error without a client, enabled or not', () => {
    client.current = null
    const { result } = renderHook(() => useServerRead(vi.fn(), 'the list', false))
    expect(result.current.state).toEqual({ status: 'error' })
  })

  it('says error when the read fails', async () => {
    const read = vi.fn().mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useServerRead(read, 'the list'))
    await waitFor(() => expect(result.current.state).toEqual({ status: 'error' }))
  })
})

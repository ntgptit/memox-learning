import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { usePublicFlag } from './use-public-flag'

const auth = vi.hoisted(() => ({ state: { status: 'signedIn', session: { user: { id: 'u1' } } } as { status: string; session?: { user: { id: string } } } }))
const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: auth.state }) }))
vi.mock('@/infrastructure/supabase/client', () => {
  const client = { rpc }
  return { getSupabaseClient: () => client }
})

const FLAG = 'feature.private_exam_publish'

beforeEach(() => {
  localStorage.clear()
  rpc.mockReset()
  auth.state = { status: 'signedIn', session: { user: { id: 'u1' } } }
})

afterEach(() => vi.useRealTimers())

describe('usePublicFlag', () => {
  it('is on once the server says so, and remembers it for the next time', async () => {
    rpc.mockResolvedValue({ data: { [FLAG]: true }, error: null })
    const { result } = renderHook(() => usePublicFlag(FLAG))
    expect(result.current).toBe(false)
    await waitFor(() => expect(result.current).toBe(true))
    rpc.mockReturnValue(new Promise(() => undefined))
    expect(renderHook(() => usePublicFlag(FLAG)).result.current).toBe(true)
  })

  it('is off when the read fails and nothing is remembered', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('offline') })
    const { result } = renderHook(() => usePublicFlag(FLAG))
    await waitFor(() => expect(rpc).toHaveBeenCalled())
    expect(result.current).toBe(false)
  })

  it('keeps the remembered answer offline', async () => {
    localStorage.setItem('studybloom.publicFlags.u1', JSON.stringify({ [FLAG]: true }))
    rpc.mockResolvedValue({ data: null, error: new Error('offline') })
    const { result } = renderHook(() => usePublicFlag(FLAG))
    await waitFor(() => expect(rpc).toHaveBeenCalled())
    expect(result.current).toBe(true)
  })

  it('takes an answer that comes after the wait ran out, without a warning', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let answer: (result: unknown) => void = () => undefined
    rpc.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { result } = renderHook(() => usePublicFlag(FLAG))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(result.current).toBe(false)
    vi.useRealTimers()
    answer({ data: { [FLAG]: true }, error: null })
    await waitFor(() => expect(result.current).toBe(true))
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('is off when signed out, without asking', () => {
    auth.state = { status: 'signedOut' }
    expect(renderHook(() => usePublicFlag(FLAG)).result.current).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })
})

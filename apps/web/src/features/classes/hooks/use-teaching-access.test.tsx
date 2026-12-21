import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useTeachingAccess } from './use-teaching-access'

type Capability = { scopeKind: string; scopeId: string | null; capability: string }

const fake = vi.hoisted(() => ({
  auth: { status: 'signedIn', session: { user: { id: 'u1' } } } as { status: string; session?: { user: { id: string } } },
  list: vi.fn<() => Promise<Capability[]>>(),
  client: {} as object,
}))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: fake.auth }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => fake.client }))
vi.mock('../data/class-rpc', () => ({
  listMyCapabilities: () => fake.list(),
  canTeach: (capabilities: readonly Capability[]) => capabilities.some((item) => item.capability === 'class.create'),
}))

const TEACHER: Capability[] = [{ scopeKind: 'global', scopeId: null, capability: 'class.create' }]

describe('useTeachingAccess', () => {
  beforeEach(() => {
    localStorage.clear()
    fake.auth = { status: 'signedIn', session: { user: { id: 'u1' } } }
    fake.client = {}
    fake.list.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('says whether the user can teach and remembers it', async () => {
    fake.list.mockResolvedValue(TEACHER)
    const { result } = renderHook(() => useTeachingAccess())
    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', canTeach: true, fresh: true }))
    expect(localStorage.getItem('studybloom.canTeach.u1')).toBe('true')
  })

  it('keeps the remembered answer and warns when the request fails', async () => {
    localStorage.setItem('studybloom.canTeach.u1', 'true')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fake.list.mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useTeachingAccess())
    expect(result.current).toEqual({ status: 'ready', canTeach: true, fresh: false })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', canTeach: true, fresh: true }))
    expect(warn).toHaveBeenCalledOnce()
  })

  it('falls back to the remembered answer when the server is slow, then takes its late answer without a warning', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let answer: (capabilities: Capability[]) => void = () => undefined
    fake.list.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { result } = renderHook(() => useTeachingAccess())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(result.current).toEqual({ status: 'ready', canTeach: false, fresh: true })
    vi.useRealTimers()
    answer(TEACHER)
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', canTeach: true, fresh: true }))
    expect(localStorage.getItem('studybloom.canTeach.u1')).toBe('true')
    expect(warn).not.toHaveBeenCalled()
  })

  it('cannot teach when nobody is signed in, without asking', () => {
    fake.auth = { status: 'signedOut' }
    const { result } = renderHook(() => useTeachingAccess())
    expect(result.current).toEqual({ status: 'ready', canTeach: false, fresh: true })
    expect(fake.list).not.toHaveBeenCalled()
  })
})

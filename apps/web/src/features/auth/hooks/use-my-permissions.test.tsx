import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useMyPermissions, usePermission } from './use-my-permissions'

const fake = vi.hoisted(() => ({
  auth: { status: 'signedIn', session: { user: { id: 'u1' } } } as { status: string; session?: { user: { id: string } } },
  read: vi.fn<() => Promise<readonly string[]>>(),
  client: {} as object,
}))
vi.mock('./auth-context', () => ({ useAuth: () => ({ state: fake.auth }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => fake.client }))
vi.mock('../data/my-permissions-reader', () => ({ readMyPermissions: () => fake.read() }))

describe('useMyPermissions', () => {
  beforeEach(() => {
    localStorage.clear()
    fake.auth = { status: 'signedIn', session: { user: { id: 'u1' } } }
    fake.client = {}
    fake.read.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('loads, then lists the permissions the server gives and remembers them', async () => {
    fake.read.mockResolvedValue(['audit.view', 'users.view'])
    const { result } = renderHook(() => useMyPermissions())
    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', permissions: ['audit.view', 'users.view'], fresh: true }))
    expect(JSON.parse(localStorage.getItem('studybloom.permissions.u1') ?? 'null')).toEqual(['audit.view', 'users.view'])
  })

  it('shows the remembered permissions as not fresh until the server answers, and keeps them when it fails', async () => {
    localStorage.setItem('studybloom.permissions.u1', JSON.stringify(['logs.view', 7]))
    fake.read.mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useMyPermissions())
    expect(result.current).toEqual({ status: 'ready', permissions: ['logs.view'], fresh: false })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', permissions: ['logs.view'], fresh: true }))
  })

  it('falls back to the remembered permissions when the server is slow, then takes its late answer without a warning', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let answer: (permissions: readonly string[]) => void = () => undefined
    fake.read.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { result } = renderHook(() => useMyPermissions())
    expect(result.current).toEqual({ status: 'loading' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(result.current).toEqual({ status: 'ready', permissions: [], fresh: true })
    vi.useRealTimers()
    answer(['logs.view'])
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', permissions: ['logs.view'], fresh: true }))
    expect(JSON.parse(localStorage.getItem('studybloom.permissions.u1') ?? 'null')).toEqual(['logs.view'])
    expect(warn).not.toHaveBeenCalled()
  })

  it('gives no permission when nobody is signed in', () => {
    fake.auth = { status: 'signedOut' }
    const { result } = renderHook(() => useMyPermissions())
    expect(result.current).toEqual({ status: 'ready', permissions: [], fresh: true })
    expect(fake.read).not.toHaveBeenCalled()
  })
})

describe('usePermission', () => {
  beforeEach(() => {
    localStorage.clear()
    fake.auth = { status: 'signedIn', session: { user: { id: 'u1' } } }
  })

  it('is true only once the permission is listed', async () => {
    fake.read.mockResolvedValue(['exams.publish'])
    const { result } = renderHook(() => [usePermission('exams.publish'), usePermission('wallet.coins.adjust')])
    expect(result.current).toEqual([false, false])
    await waitFor(() => expect(result.current).toEqual([true, false]))
  })
})

describe('usePermission shares one request', () => {
  beforeEach(() => {
    localStorage.clear()
    fake.auth = { status: 'signedIn', session: { user: { id: 'u1' } } }
    fake.client = {}
    fake.read.mockReset()
  })

  it('asks the server once for ten hooks that mount together, and again for another user', async () => {
    fake.read.mockResolvedValue(['logs.view'])
    const hooks = Array.from({ length: 10 }, () => renderHook(() => usePermission('logs.view')))
    await waitFor(() => expect(hooks.every((hook) => hook.result.current)).toBe(true))
    expect(fake.read).toHaveBeenCalledTimes(1)
    fake.auth = { status: 'signedIn', session: { user: { id: 'u2' } } }
    hooks[0]!.rerender()
    await waitFor(() => expect(fake.read).toHaveBeenCalledTimes(2))
  })
})

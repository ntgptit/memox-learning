import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSupportUserContext } from './use-support-user-context'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), hasClient: true }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => (mocks.hasClient ? { rpc: mocks.rpc } : null) }))

const userRecord = (id: string) => ({
  id, email: `${id}@example.com`, display_name: `Learner ${id}`, native_language_id: null, learning_goal: null, created_at: '2026-11-01T00:00:00Z',
  last_sign_in_at: '2026-12-16T07:00:00Z', status: 'active', roles: [], is_super_admin: false, deactivated_at: null, deactivation_reason: null,
  deck_count: '3', card_count: 120, session_count: 9, last_study_at: '2026-12-16T06:00:00Z',
})

const logRecord = (id: string, level: string) => ({
  id, received_at: '2026-12-16T07:30:00Z', occurred_at: '2026-12-16T07:29:00Z', level, logger: 'sync', message: `${level} ${id}`, details: null,
  device_id: 'd1', owner_id: 'u1', session_id: 's1', app_version: '1.4.0', context: {}, device: 'android|app', total: 2,
})

function answer(name: string, args: { p_user?: string; p_owner?: string }) {
  if (name === 'fc_accounts_get_user') return Promise.resolve({ data: [userRecord(args.p_user ?? '')], error: null })
  if (name === 'fc_admin_list_client_logs') return Promise.resolve({ data: [logRecord('l1', 'error'), logRecord('l2', 'warn'), logRecord('l3', 'info')], error: null })
  return Promise.resolve({ data: null, error: { code: 'XX000', message: 'unknown' } })
}

describe('useSupportUserContext', () => {
  beforeEach(() => {
    mocks.hasClient = true
    mocks.rpc.mockReset()
    mocks.rpc.mockImplementation(answer)
  })

  it('is idle and reads nothing without an open conversation', async () => {
    const { result } = renderHook(() => useSupportUserContext(null))
    await Promise.resolve()
    expect(result.current.profile).toEqual({ status: 'idle' })
    expect(result.current.logs).toEqual({ status: 'idle' })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('reads the profile and the latest problems of the last 24 hours of the learner', async () => {
    const { result } = renderHook(() => useSupportUserContext('u1'))
    expect(result.current.profile).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current.logs.status).toBe('ready'))
    await waitFor(() => expect(result.current.profile.status).toBe('ready'))
    expect(result.current.profile).toMatchObject({ value: { id: 'u1', displayName: 'Learner u1', deckCount: 3, lastStudyAt: '2026-12-16T06:00:00Z' } })
    const logs = result.current.logs.status === 'ready' ? result.current.logs.value : []
    expect(logs.map((entry) => [entry.id, entry.level])).toEqual([['l1', 'error'], ['l2', 'warn']])
    expect(logs[0]).toEqual({ id: 'l1', receivedAt: '2026-12-16T07:30:00Z', level: 'error', logger: 'sync', message: 'error l1', appVersion: '1.4.0', device: 'android|app' })
    const [, args] = mocks.rpc.mock.calls.find(([name]) => name === 'fc_admin_list_client_logs') as [string, Record<string, unknown>]
    expect(args).toMatchObject({ p_owner: 'u1', p_levels: ['error', 'warn'], p_limit: 5, p_offset: 0, p_sort: 'received_desc' })
    const from = Date.parse(args.p_from as string)
    expect(Date.now() - from).toBeGreaterThanOrEqual(86_400_000 - 1000)
    expect(Date.now() - from).toBeLessThan(86_400_000 + 60_000)
  })

  it('never shows the previous learner while the next one loads', async () => {
    const { result, rerender } = renderHook(({ userId }) => useSupportUserContext(userId), { initialProps: { userId: 'u1' as string | null } })
    await waitFor(() => expect(result.current.profile.status).toBe('ready'))
    rerender({ userId: 'u2' })
    expect(result.current.profile).toEqual({ status: 'loading' })
    expect(result.current.logs).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current.profile).toMatchObject({ status: 'ready', value: { id: 'u2' } }))
  })

  it('says denied for a part the agent may not read, and error for a failed read, each on its own', async () => {
    mocks.rpc.mockImplementation((name: string, args: { p_user?: string }) =>
      name === 'fc_admin_list_client_logs' ? Promise.resolve({ data: null, error: { code: '42501', message: 'admin role required' } }) : answer(name, args),
    )
    const { result } = renderHook(() => useSupportUserContext('u1'))
    await waitFor(() => expect(result.current.logs).toEqual({ status: 'denied' }))
    await waitFor(() => expect(result.current.profile.status).toBe('ready'))

    mocks.rpc.mockImplementation((name: string, args: { p_user?: string }) =>
      name === 'fc_accounts_get_user' ? Promise.resolve({ data: null, error: { code: '08006', message: 'down' } }) : answer(name, args),
    )
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.profile).toEqual({ status: 'error' }))
    await waitFor(() => expect(result.current.logs.status).toBe('ready'))
  })

  it('says denied when the profile read is refused', async () => {
    mocks.rpc.mockImplementation((name: string, args: { p_user?: string }) =>
      name === 'fc_accounts_get_user' ? Promise.resolve({ data: null, error: { code: '42501', message: 'admin role required' } }) : answer(name, args),
    )
    const { result } = renderHook(() => useSupportUserContext('u1'))
    await waitFor(() => expect(result.current.profile).toEqual({ status: 'denied' }))
  })

  it('reads again on reload', async () => {
    const { result } = renderHook(() => useSupportUserContext('u1'))
    await waitFor(() => expect(result.current.logs.status).toBe('ready'))
    expect(mocks.rpc).toHaveBeenCalledTimes(2)
    act(() => result.current.reload())
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(4))
  })

  it('is an error without a backend', () => {
    mocks.hasClient = false
    const { result } = renderHook(() => useSupportUserContext('u1'))
    expect(result.current.profile).toEqual({ status: 'error' })
  })
})

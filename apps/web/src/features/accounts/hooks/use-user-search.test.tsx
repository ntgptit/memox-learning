import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AdminUserRow } from '../data/user-admin'

import { USER_SEARCH_DELAY_MS, USER_SEARCH_LIMIT, useUserSearch } from './use-user-search'

const rpc = vi.hoisted(() => ({ searchUsers: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/user-admin', () => ({ searchUsers: rpc.searchUsers }))

const user = (id: string): AdminUserRow => ({ id, email: `${id}@example.com`, displayName: null, nativeLanguageId: null, learningGoal: null, createdAt: '', lastSignInAt: null, status: 'active', roles: [], isSuperAdmin: false })

beforeEach(() => {
  vi.useFakeTimers()
  rpc.searchUsers.mockReset()
})
afterEach(() => vi.useRealTimers())

const settle = async (ms = USER_SEARCH_DELAY_MS) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe('useUserSearch', () => {
  it('reads nothing while closed and the first accounts once opened', async () => {
    rpc.searchUsers.mockResolvedValue([user('a')])
    const { result, rerender } = renderHook(({ open, query }) => useUserSearch(open, query), { initialProps: { open: false, query: '' } })
    await settle()
    expect(rpc.searchUsers).not.toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
    rerender({ open: true, query: '' })
    expect(result.current.status).toBe('searching')
    await settle()
    expect(rpc.searchUsers).toHaveBeenCalledWith(client, '', USER_SEARCH_LIMIT)
    expect(result.current).toEqual({ status: 'ready', users: [user('a')] })
  })

  it('searches once typing stops, and an older answer never replaces a newer one', async () => {
    let answerOld: (rows: AdminUserRow[]) => void = () => {}
    rpc.searchUsers.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve))).mockResolvedValueOnce([user('ann')])
    const { result, rerender } = renderHook(({ query }) => useUserSearch(true, query), { initialProps: { query: 'a' } })
    await settle()
    rerender({ query: 'an' })
    await settle(USER_SEARCH_DELAY_MS / 2)
    rerender({ query: 'ann' })
    await settle()
    expect(rpc.searchUsers).toHaveBeenCalledTimes(2)
    expect(rpc.searchUsers).toHaveBeenLastCalledWith(client, 'ann', USER_SEARCH_LIMIT)
    await act(async () => answerOld([user('old')]))
    expect(result.current).toEqual({ status: 'ready', users: [user('ann')] })
  })

  it('says when the search failed', async () => {
    rpc.searchUsers.mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useUserSearch(true, 'x'))
    await settle()
    expect(result.current.status).toBe('error')
  })
})

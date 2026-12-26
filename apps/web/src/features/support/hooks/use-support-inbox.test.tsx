import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { InboxRow } from '../domain/support-admin'

import { INBOX_PAGE, POLL_MS, useSupportInbox } from './use-support-inbox'

const mocks = vi.hoisted(() => ({ list: vi.fn(), client: {} as unknown }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => mocks.client }))
vi.mock('../data/support-admin-rpc', () => ({ listConversations: mocks.list }))

const row = (id: string, at = '2026-11-25T09:00:00Z'): InboxRow => ({ id, userId: `u-${id}`, status: 'open', lastMessageAt: at, lastMessageBy: 'user', blockedUntil: null, displayName: id, emailMasked: 'x***@x.com', unreadCount: 1, preview: 'hi' })

const base = { filter: 'open', query: '', online: true, live: 'connected', signal: null } as const

describe('useSupportInbox', () => {
  beforeEach(() => {
    mocks.client = {}
    mocks.list.mockReset()
    mocks.list.mockResolvedValue([row('a')])
  })
  afterEach(() => vi.useRealTimers())

  it('reads the first page for the tab and says it is ready', async () => {
    const { result } = renderHook(() => useSupportInbox(base))
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(mocks.list).toHaveBeenCalledWith({}, { status: 'open', query: '', before: null, limit: INBOX_PAGE })
    expect(result.current.rows.map((r) => r.id)).toEqual(['a'])
    expect(result.current.hasMore).toBe(false)
  })

  it('asks for every status on "all", and clears stale rows into loading when switching to "closed"', async () => {
    const { result, rerender } = renderHook((props) => useSupportInbox(props), { initialProps: base as Parameters<typeof useSupportInbox>[0] })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    let resolveClosed: (rows: InboxRow[]) => void = () => undefined
    mocks.list.mockReturnValueOnce(new Promise<InboxRow[]>((resolve) => (resolveClosed = resolve)))
    rerender({ ...base, filter: 'closed' })
    expect(result.current.status).toBe('loading')
    expect(result.current.rows).toEqual([])
    expect(mocks.list).toHaveBeenLastCalledWith({}, { status: 'closed', query: '', before: null, limit: INBOX_PAGE })
    act(() => resolveClosed([{ ...row('c2'), status: 'closed' }]))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.rows.map((r) => r.id)).toEqual(['c2'])
    rerender({ ...base, filter: 'all' })
    await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith({}, { status: null, query: '', before: null, limit: INBOX_PAGE }))
  })

  it('reads the search text after a pause, not on every key', async () => {
    const { rerender } = renderHook((props) => useSupportInbox(props), { initialProps: base as Parameters<typeof useSupportInbox>[0] })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1))
    vi.useFakeTimers()
    rerender({ ...base, query: 'l' })
    rerender({ ...base, query: 'la' })
    rerender({ ...base, query: 'lan' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(mocks.list).toHaveBeenLastCalledWith({}, { status: 'open', query: 'lan', before: null, limit: INBOX_PAGE })
  })

  it('reads again on each live signal', async () => {
    const { rerender } = renderHook((props) => useSupportInbox(props), { initialProps: base as Parameters<typeof useSupportInbox>[0] })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1))
    rerender({ ...base, signal: { event: 'message', conversationId: 'a', n: 1 } })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2))
    rerender({ ...base, signal: { event: 'message', conversationId: 'a', n: 2 } })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(3))
  })

  it('polls every 30 seconds while the live channel is not connected, and not while it is', async () => {
    const { rerender } = renderHook((props) => useSupportInbox(props), { initialProps: base as Parameters<typeof useSupportInbox>[0] })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1))
    vi.useFakeTimers()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS * 2)
    })
    expect(mocks.list).toHaveBeenCalledTimes(1)
    rerender({ ...base, live: 'lost' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS + 10)
    })
    expect(mocks.list).toHaveBeenCalledTimes(2)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS)
    })
    expect(mocks.list).toHaveBeenCalledTimes(3)
  })

  it('reads nothing offline', async () => {
    const { result } = renderHook(() => useSupportInbox({ ...base, online: false }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mocks.list).not.toHaveBeenCalled()
    expect(result.current.status).toBe('loading')
  })

  it('says error when the read fails', async () => {
    mocks.list.mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useSupportInbox(base))
    await waitFor(() => expect(result.current.status).toBe('error'))
  })

  it('a slower earlier read never replaces a newer one', async () => {
    let releaseFirst: (rows: InboxRow[]) => void = () => undefined
    mocks.list.mockReturnValueOnce(new Promise<InboxRow[]>((resolve) => (releaseFirst = resolve)))
    mocks.list.mockResolvedValueOnce([row('new')])
    const { result, rerender } = renderHook((props) => useSupportInbox(props), { initialProps: base as Parameters<typeof useSupportInbox>[0] })
    rerender({ ...base, filter: 'all' })
    await waitFor(() => expect(result.current.rows.map((r) => r.id)).toEqual(['new']))
    releaseFirst([row('old')])
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(result.current.rows.map((r) => r.id)).toEqual(['new'])
  })

  it('loads the next page after the oldest row, without repeating a row', async () => {
    mocks.list.mockResolvedValueOnce(Array.from({ length: INBOX_PAGE }, (_, index) => row(`r${index}`, `2026-11-25T09:${String(59 - index).padStart(2, '0')}:00Z`)))
    const { result } = renderHook(() => useSupportInbox(base))
    await waitFor(() => expect(result.current.hasMore).toBe(true))
    mocks.list.mockResolvedValueOnce([row('r29'), row('r30', '2026-11-25T08:00:00Z')])
    act(() => result.current.loadMore())
    await waitFor(() => expect(result.current.rows).toHaveLength(INBOX_PAGE + 1))
    expect(mocks.list).toHaveBeenLastCalledWith({}, { status: 'open', query: '', before: '2026-11-25T09:30:00Z', limit: INBOX_PAGE })
    expect(result.current.hasMore).toBe(false)
  })
})

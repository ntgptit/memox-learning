import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AdminMessage } from '../domain/support-admin'

import { useSupportConversation } from './use-support-conversation'

const mocks = vi.hoisted(() => ({ list: vi.fn(), reply: vi.fn(), mark: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({}) }))
vi.mock('../data/support-admin-rpc', () => ({ listMessages: mocks.list, replyToUser: mocks.reply, markConversationRead: mocks.mark }))

const message = (id: string, kind: string, at: string): AdminMessage => ({ id, conversationId: 'c1', senderKind: kind, senderId: null, senderName: null, body: `text ${id}`, systemEvent: null, hiddenAt: null, hiddenReason: null, createdAt: at })

const base = { conversationId: 'c1', userId: 'u1', online: true, signal: null, onRead: vi.fn() }

describe('useSupportConversation', () => {
  beforeEach(() => {
    mocks.list.mockReset()
    mocks.list.mockResolvedValue([message('b', 'agent', '2026-11-25T09:00:00Z'), message('a', 'user', '2026-11-25T08:00:00Z')])
    mocks.reply.mockReset()
    mocks.reply.mockResolvedValue(undefined)
    mocks.mark.mockReset()
    mocks.mark.mockResolvedValue(undefined)
    base.onRead = vi.fn()
  })

  it('reads the newest page and shows it in reading order', async () => {
    const { result } = renderHook(() => useSupportConversation(base))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(mocks.list).toHaveBeenCalledWith({}, 'c1', null, 50)
    expect(result.current.entries.map((entry) => entry.id)).toEqual(['a', 'b'])
  })

  it('marks the conversation read once its newest message is shown, and tells the inbox', async () => {
    const { rerender } = renderHook((props) => useSupportConversation(props), { initialProps: base })
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledWith({}, 'c1'))
    await waitFor(() => expect(base.onRead).toHaveBeenCalled())
    rerender({ ...base })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(mocks.mark).toHaveBeenCalledTimes(1)
  })

  it('reads nothing offline', async () => {
    renderHook(() => useSupportConversation({ ...base, online: false }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('says error when the read fails', async () => {
    mocks.list.mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useSupportConversation(base))
    await waitFor(() => expect(result.current.status).toBe('error'))
  })

  it('reads again for a signal about this conversation, not for another', async () => {
    const { rerender } = renderHook((props) => useSupportConversation(props), { initialProps: base as Parameters<typeof useSupportConversation>[0] })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1))
    rerender({ ...base, signal: { event: 'message', conversationId: 'other', n: 1 } })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(mocks.list).toHaveBeenCalledTimes(1)
    rerender({ ...base, signal: { event: 'message', conversationId: 'c1', n: 2 } })
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2))
  })

  it('sends a reply to the person with a made id, then reads again', async () => {
    const { result } = renderHook(() => useSupportConversation(base))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    let ok = false
    await act(async () => {
      ok = await result.current.reply('  Chào bạn  ')
    })
    expect(ok).toBe(true)
    expect(mocks.reply).toHaveBeenCalledWith({}, 'u1', expect.stringMatching(/^[0-9a-f-]{36}$/) as string, 'Chào bạn')
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2))
    expect(result.current.replyState).toBe('idle')
  })

  it('keeps the id when the same text is sent again after a failure, and makes a new one for another text', async () => {
    mocks.reply.mockRejectedValueOnce(new Error('network'))
    const { result } = renderHook(() => useSupportConversation(base))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    await act(async () => {
      expect(await result.current.reply('hello')).toBe(false)
    })
    expect(result.current.replyState).toBe('failed')
    await act(async () => {
      await result.current.reply('hello')
    })
    await act(async () => {
      await result.current.reply('different')
    })
    const ids = mocks.reply.mock.calls.map((call) => call[2] as string)
    expect(ids[0]).toBe(ids[1])
    expect(ids[2]).not.toBe(ids[0])
  })

  it('sends nothing for a blank reply', async () => {
    const { result } = renderHook(() => useSupportConversation(base))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    await act(async () => {
      expect(await result.current.reply('  ')).toBe(false)
    })
    expect(mocks.reply).not.toHaveBeenCalled()
  })

  it('starts clean for another conversation', async () => {
    const { result, rerender } = renderHook((props) => useSupportConversation(props), { initialProps: base as Parameters<typeof useSupportConversation>[0] })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    mocks.list.mockResolvedValue([message('z', 'user', '2026-11-25T10:00:00Z')])
    rerender({ ...base, conversationId: 'c2' })
    await waitFor(() => expect(result.current.entries.map((entry) => entry.id)).toEqual(['z']))
  })
})

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { pendingCrud } from '../../../../tests/pending-crud'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { readDraft, writeDraft } from '../data/support-draft'
import { usePendingMessagesStore } from '../stores/pending-messages-store'

import { useSupportChat } from './use-support-chat'

const mocks = vi.hoisted(() => ({ database: null as unknown, rpc: vi.fn(), online: true, hasClient: true }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => mocks.database }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => (mocks.hasClient ? { rpc: mocks.rpc } : null) }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => mocks.online }))

const USER = '00000000-0000-4000-8000-0000000000bb'

class FakeLocalDatabase extends SqliteTestDatabase {
  private handlers: (() => void)[] = []

  onChangeWithCallback(handler: { onChange: () => void | Promise<void> }): () => void {
    const run = () => void handler.onChange()
    this.handlers.push(run)
    return () => {
      this.handlers = this.handlers.filter((candidate) => candidate !== run)
    }
  }

  changed(): void {
    for (const handler of this.handlers) handler()
  }

  addConversation(userReadAt = '1970-01-01T00:00:00.000Z'): void {
    this.raw
      .prepare('INSERT INTO support_conversations (id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run('c1', USER, 'open', '2026-11-25T09:00:00.000Z', 'agent', userReadAt, '1970-01-01T00:00:00.000Z', null, null, '2026-11-25T09:00:00.000Z')
  }

  addMessage(id: string, createdAt: string, kind = 'user'): void {
    this.raw
      .prepare('INSERT INTO support_messages (id, conversation_id, user_id, sender_kind, sender_name, body, system_event, hidden_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, 'c1', USER, kind, null, `text ${id}`, null, null, createdAt)
  }
}

const OK = { data: { duplicate: false, status: 'open' }, error: null }

describe('useSupportChat', () => {
  let database: FakeLocalDatabase

  beforeEach(() => {
    database = new FakeLocalDatabase(localSchemaSql())
    mocks.database = database
    mocks.online = true
    mocks.hasClient = true
    mocks.rpc.mockReset()
    mocks.rpc.mockResolvedValue(OK)
    usePendingMessagesStore.setState({ ownerId: null, messages: [] })
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stays loading without a database, then shows the messages of the conversation', async () => {
    mocks.database = null
    expect(renderHook(() => useSupportChat(USER)).result.current.status).toBe('loading')
    mocks.database = database
    database.addConversation()
    database.addMessage('m1', '2026-11-25T08:00:00.000Z')
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.entries.map((entry) => entry.id)).toEqual(['m1'])
    expect(result.current.conversation?.id).toBe('c1')
  })

  it('sends the draft by RPC with one id, shows it sent at once, and forgets the saved draft', async () => {
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setDraft('  hello team  '))
    expect(readDraft(USER)).toBe('  hello team  ')
    expect(result.current.canSend).toEqual({ ok: true })
    act(() => result.current.send())
    expect(result.current.draft).toBe('')
    expect(mocks.rpc).toHaveBeenCalledWith('fc_support_send_message', { p_id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string, p_body: 'hello team' })
    await waitFor(() => expect(result.current.entries[0]).toMatchObject({ kind: 'own', text: 'hello team', delivery: 'sent' }))
    expect(readDraft(USER)).toBe('')
  })

  it('shows the message once when its row arrives with the same id', async () => {
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setDraft('hello'))
    act(() => result.current.send())
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    const id = result.current.entries[0]?.id ?? ''
    database.addConversation()
    database.addMessage(id, '2026-11-25T09:00:01.000Z')
    act(() => database.changed())
    await waitFor(() => expect(result.current.entries[0]).toMatchObject({ id, at: '2026-11-25T09:00:01.000Z' }))
    expect(result.current.entries).toHaveLength(1)
    expect(usePendingMessagesStore.getState().messages).toHaveLength(0)
  })

  it('never sends or queues anything offline, and keeps the draft', async () => {
    mocks.online = false
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setDraft('typed offline'))
    expect(result.current.canSend).toEqual({ ok: false, reason: 'offline' })
    act(() => result.current.send())
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(result.current.entries).toEqual([])
    expect(result.current.draft).toBe('typed offline')
    expect(readDraft(USER)).toBe('typed offline')
  })

  it('restores the draft of the account after a reload', () => {
    writeDraft(USER, 'unsent')
    expect(renderHook(() => useSupportChat(USER)).result.current.draft).toBe('unsent')
    expect(renderHook(() => useSupportChat('someone-else')).result.current.draft).toBe('')
  })

  it('marks a refused or unanswered message failed, retries it with the same id, and can discard it', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: 'SP002', message: 'too many', details: null } })
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setDraft('hello'))
    act(() => result.current.send())
    await waitFor(() => expect(result.current.entries[0]).toMatchObject({ delivery: 'failed', failure: 'rate_limited' }))
    const failedId = result.current.entries[0]?.id ?? ''
    expect(readDraft(USER)).toBe('hello')
    act(() => result.current.retry(failedId))
    await waitFor(() => expect(result.current.entries[0]).toMatchObject({ id: failedId, delivery: 'sent' }))
    expect(mocks.rpc.mock.calls.map(([, params]) => (params as { p_id: string }).p_id)).toEqual([failedId, failedId])

    mocks.rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    act(() => result.current.setDraft('second'))
    act(() => result.current.send())
    await waitFor(() => expect(result.current.entries[1]).toMatchObject({ delivery: 'failed', failure: 'network' }))
    act(() => result.current.discard(result.current.entries[1]?.id ?? ''))
    expect(result.current.entries).toHaveLength(1)
  })

  it('does not retry offline, and fails a send when there is no backend configured', async () => {
    mocks.hasClient = false
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.setDraft('hello'))
    act(() => result.current.send())
    await waitFor(() => expect(result.current.entries[0]).toMatchObject({ delivery: 'failed', failure: 'network' }))
    mocks.online = false
    const id = result.current.entries[0]?.id ?? ''
    act(() => result.current.retry(id))
    expect(result.current.entries[0]).toMatchObject({ delivery: 'failed' })
  })

  it('loads older messages a page at a time', async () => {
    database.addConversation()
    for (let index = 0; index < 60; index += 1) database.addMessage(`m${String(index).padStart(2, '0')}`, `2026-11-25T08:${String(index).padStart(2, '0')}:00.000Z`)
    const { result } = renderHook(() => useSupportChat(USER))
    await waitFor(() => expect(result.current.entries).toHaveLength(50))
    expect(result.current.hasOlder).toBe(true)
    act(() => result.current.loadOlder())
    await waitFor(() => expect(result.current.entries).toHaveLength(60))
    expect(result.current.hasOlder).toBe(false)
  })

  describe('read marks', () => {
    const marks = () => pendingCrud(database, 'support_marks').map((entry) => entry.data)

    it('queues one mark after the screen rests, for the newest message shown', async () => {
      database.addConversation()
      const { result } = renderHook(() => useSupportChat(USER))
      await waitFor(() => expect(result.current.status).toBe('ready'))
      vi.useFakeTimers()
      act(() => result.current.viewed('2026-11-25T09:00:00.000Z'))
      act(() => result.current.viewed('2026-11-25T09:00:05.000Z'))
      expect(marks()).toEqual([])
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000)
      })
      expect(marks()).toEqual([{ op: 'read', through: '2026-11-25T09:00:05.000Z' }])
      act(() => result.current.viewed('2026-11-25T09:00:05.000Z'))
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1500)
      })
      expect(marks()).toHaveLength(1)
    })

    it('queues nothing for a message the server already counts as read, or for nothing', async () => {
      database.addConversation('2026-11-25T09:30:00.000Z')
      const { result } = renderHook(() => useSupportChat(USER))
      await waitFor(() => expect(result.current.status).toBe('ready'))
      vi.useFakeTimers()
      act(() => result.current.viewed('2026-11-25T09:00:00.000Z'))
      act(() => result.current.viewed(null))
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000)
      })
      expect(marks()).toEqual([])
    })

    it('sends the pending mark when the screen goes away before the delay ends', async () => {
      database.addConversation()
      const { result, unmount } = renderHook(() => useSupportChat(USER))
      await waitFor(() => expect(result.current.status).toBe('ready'))
      act(() => result.current.viewed('2026-11-25T09:00:00.000Z'))
      unmount()
      await waitFor(() => expect(marks()).toEqual([{ op: 'read', through: '2026-11-25T09:00:00.000Z' }]))
    })
  })
})

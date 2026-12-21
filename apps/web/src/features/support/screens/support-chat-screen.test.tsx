import { act, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { localSchemaSql } from '../../../../tests/local-schema'
import { pendingCrud } from '../../../../tests/pending-crud'
import { renderWithIntl } from '../../../../tests/render'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { SupportChatScreen } from './support-chat-screen'
import { SupportChatView } from '../ui/support-chat-view'

const sqlite = vi.hoisted(() => ({ current: null as unknown }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => sqlite.current }))
vi.mock('../ui/support-chat-view', () => ({ SupportChatView: vi.fn(() => null) }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state }) }))
vi.mock('../hooks/use-support-chat', () => ({ useSupportChat: () => chat }))
vi.mock('../hooks/use-support-enabled', () => ({ useSupportEnabled: () => enabled }))
vi.mock('../hooks/use-support-push', () => ({ useSupportPush: () => push }))

const view = () => vi.mocked(SupportChatView).mock.calls.at(-1)![0]

let enabled = true
const state = { status: 'loading', session: { user: { id: 'u' } } }
const push = { state: 'prompt', failed: false, enable: vi.fn() }
const chat = {
  status: 'loading', viewed: vi.fn(), send: vi.fn(), entries: [] as unknown[],
  canSend: { ok: true, reason: '' }, conversation: null as null | { blocked_until: string },
}

beforeEach(() => {
  vi.clearAllMocks()
  sqlite.current = null
  enabled = true
  state.status = 'loading'
  push.state = 'prompt'
  push.failed = false
  chat.status = 'loading'
  chat.entries = []
  chat.canSend = { ok: true, reason: '' }
  chat.conversation = null
})

it('groups messages by local day and hour, shows delivery state and marks the newest timestamp viewed', () => {
  const { rerender } = renderWithIntl(<SupportChatScreen />)
  expect(view().pushOffer).toBeNull()
  expect(chat.viewed).not.toHaveBeenCalled()
  state.status = 'signedIn'
  chat.status = 'ready'
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
  const own = (id: string, delivery: string, time: string | null) => ({ kind: 'own', id, text: id, at: time, delivery, failure: null })
  chat.entries = [
    own('first', 'seen', at(1, 21)), { kind: 'team', id: 'team', at: at(1, 21, 30), text: 'Hello', senderName: 'An' },
    { kind: 'system', id: 'sys', event: 'received', at: at(1, 23, 50) },
    own('retry', 'failed', at(2, 0, 5)), { ...own('error', 'failed', at(2, 0, 5)), failure: 'network' },
    own('pending', 'sending', null), own('last', 'sent', at(2, 0, 6)),
  ]
  rerender(<SupportChatScreen />)
  expect(view().items.filter(item => item.kind === 'time')).toHaveLength(3)
  expect(view().items.filter(item => item.kind === 'own')).toMatchObject([
    { status: null }, { failed: true, failure: null }, { failure: expect.any(String) },
    { status: expect.any(String) }, { status: expect.any(String) },
  ])
  expect(chat.viewed).toHaveBeenCalledWith(at(2, 0, 6))
  expect(view().pushOffer).not.toBeNull()
  act(() => { view().onSend() })
  expect(chat.send).toHaveBeenCalledOnce()
})

it('distinguishes input validation from offline, disabled and blocked chat', () => {
  push.state = 'denied'
  const { rerender } = renderWithIntl(<SupportChatScreen />)
  const reasons = new Set()
  for (const reason of ['empty', 'too_long', 'offline', 'blocked']) {
    chat.canSend = { ok: false, reason }
    rerender(<SupportChatScreen />)
    expect(view().canSend).toBe(false)
    if (reason === 'empty' || reason === 'too_long') expect(view().lockedReason).toBeNull()
    else reasons.add(view().lockedReason)
  }
  for (const blocked_until of ['infinity', '2030-01-01']) {
    chat.conversation = { blocked_until }
    rerender(<SupportChatScreen />)
    reasons.add(view().lockedReason)
  }
  enabled = false
  chat.canSend.ok = true
  chat.send.mockClear()
  rerender(<SupportChatScreen />)
  reasons.add(view().lockedReason)
  expect(reasons.size).toBe(4)
  expect(view().pushOffer).toBeNull()
  view().onSend()
  expect(chat.send).not.toHaveBeenCalled()
})

it('offers a retry when the device allows push but registering it failed', () => {
  push.state = 'granted'
  chat.entries = [{ kind: 'agent', id: 'm1', body: 'Hi', at: '2026-12-18T01:00:00Z', delivery: 'sent' }]
  renderWithIntl(<SupportChatScreen />)
  expect(view().pushOffer).toBeNull()
  push.failed = true
  renderWithIntl(<SupportChatScreen />)
  expect(view().pushOffer).toEqual({ failed: true, onEnable: push.enable })
})

class LiveDatabase extends SqliteTestDatabase {
  onChangeWithCallback(): () => void {
    return () => undefined
  }
}

it('opening the chat reads its support.reply notifications', async () => {
  const database = new LiveDatabase(localSchemaSql())
  const row = { id: 'reply-1', recipient_id: 'u', category: 'support', kind: 'support.reply', actionable: 0, counts_badge: 1, payload: '{}', count: 1, created_at: '2026-12-18T01:00:00.000Z', updated_at: '2026-12-18T01:00:00.000Z' }
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO notifications (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row))
  sqlite.current = database
  renderWithIntl(<SupportChatScreen />)
  await waitFor(() => expect(pendingCrud(database, 'notification_marks').map((entry) => [entry.data.op, entry.data.notification_id])).toEqual([['read', 'reply-1']]))
})

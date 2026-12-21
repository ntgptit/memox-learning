import { describe, expect, it } from 'vitest'

import {
  buildTranscript,
  classifySendError,
  hasUnreadAnswer,
  isBlocked,
  MAX_MESSAGE_LENGTH,
  newestMessageAt,
  sendState,
  type PendingMessage,
  type SupportConversationRow,
  type SupportMessageRow,
} from './support-chat'

const CONVERSATION: SupportConversationRow = {
  id: 'c1',
  user_id: 'u1',
  status: 'open',
  last_message_at: '2026-11-25T08:05:00.000Z',
  last_message_by: 'user',
  user_read_at: '1970-01-01T00:00:00.000Z',
  agent_read_at: '1970-01-01T00:00:00.000Z',
  blocked_until: null,
  closed_at: null,
  updated_at: '2026-11-25T08:05:00.000Z',
}

function row(id: string, kind: string, at: string, extra: Partial<SupportMessageRow> = {}): SupportMessageRow {
  return { id, conversation_id: 'c1', user_id: 'u1', sender_kind: kind, sender_name: null, body: kind === 'system' ? null : `text ${id}`, system_event: kind === 'system' ? 'received' : null, hidden_at: null, created_at: at, ...extra }
}

const pending = (id: string, extra: Partial<PendingMessage> = {}): PendingMessage => ({ id, body: `pending ${id}`, createdAt: 1, state: 'sending', failure: null, ...extra })

describe('buildTranscript', () => {
  it('orders the synced messages by server time, then id, whatever order they came in', () => {
    const entries = buildTranscript([row('b', 'user', '2026-11-25T08:00:00.000Z'), row('a', 'user', '2026-11-25T08:00:00.000Z'), row('0', 'agent', '2026-11-25T07:00:00.000Z')], [], CONVERSATION)
    expect(entries.map((entry) => entry.id)).toEqual(['0', 'a', 'b'])
  })

  it('tells own, team and system messages apart, and drops a kind a newer server adds', () => {
    const entries = buildTranscript([row('1', 'user', '2026-11-25T08:00:00.000Z'), row('2', 'agent', '2026-11-25T08:01:00.000Z', { sender_name: 'Mai' }), row('3', 'system', '2026-11-25T08:02:00.000Z'), row('4', 'bot', '2026-11-25T08:03:00.000Z')], [], CONVERSATION)
    expect(entries.map((entry) => entry.kind)).toEqual(['own', 'team', 'system'])
    expect(entries[1]).toMatchObject({ senderName: 'Mai', text: 'text 2' })
  })

  it('marks an own message seen once the team read mark has passed it, and not before', () => {
    const messages = [row('1', 'user', '2026-11-25T08:00:00.000Z'), row('2', 'user', '2026-11-25T08:10:00.000Z')]
    const entries = buildTranscript(messages, [], { ...CONVERSATION, agent_read_at: '2026-11-25T08:05:00.000Z' })
    expect(entries.map((entry) => (entry.kind === 'own' ? entry.delivery : null))).toEqual(['seen', 'sent'])
    expect(buildTranscript(messages, [], null).map((entry) => (entry.kind === 'own' ? entry.delivery : null))).toEqual(['sent', 'sent'])
  })

  it('shows the text of a hidden own message but not of a hidden team message, both flagged hidden', () => {
    const entries = buildTranscript([row('1', 'user', '2026-11-25T08:00:00.000Z', { hidden_at: 'x' }), row('2', 'agent', '2026-11-25T08:01:00.000Z', { hidden_at: 'x' })], [], CONVERSATION)
    expect(entries[0]).toMatchObject({ kind: 'own', hidden: true, text: 'text 1' })
    expect(entries[1]).toMatchObject({ kind: 'team', hidden: true, text: null })
  })

  it('reads an unknown system event as unknown', () => {
    expect(buildTranscript([row('1', 'system', '2026-11-25T08:00:00.000Z', { system_event: 'future' })], [], CONVERSATION)[0]).toMatchObject({ kind: 'system', event: 'unknown' })
  })

  it('puts pending messages after the synced ones, oldest first, with their state', () => {
    const entries = buildTranscript(
      [row('1', 'agent', '2026-11-25T08:00:00.000Z')],
      [pending('p2', { createdAt: 20, state: 'failed', failure: 'network' }), pending('p1', { createdAt: 10, state: 'sent' })],
      CONVERSATION,
    )
    expect(entries.map((entry) => entry.id)).toEqual(['1', 'p1', 'p2'])
    expect(entries[1]).toMatchObject({ delivery: 'sent', at: null })
    expect(entries[2]).toMatchObject({ delivery: 'failed', failure: 'network' })
  })

  it('shows a message once when its row has arrived: the row replaces the pending copy (same id)', () => {
    const entries = buildTranscript([row('same', 'user', '2026-11-25T08:00:00.000Z')], [pending('same')], CONVERSATION)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ id: 'same', at: '2026-11-25T08:00:00.000Z' })
  })
})

describe('newestMessageAt', () => {
  it('is the largest server time, or null for nothing', () => {
    expect(newestMessageAt([row('1', 'user', '2026-11-25T08:00:00.000Z'), row('2', 'agent', '2026-11-25T09:00:00.000Z')])).toBe('2026-11-25T09:00:00.000Z')
    expect(newestMessageAt([])).toBeNull()
  })
})

describe('hasUnreadAnswer', () => {
  it('is true when the team wrote last and the person has not read up to it', () => {
    expect(hasUnreadAnswer({ ...CONVERSATION, last_message_by: 'agent' })).toBe(true)
    expect(hasUnreadAnswer({ ...CONVERSATION, last_message_by: 'agent', user_read_at: CONVERSATION.last_message_at })).toBe(false)
    expect(hasUnreadAnswer({ ...CONVERSATION, last_message_by: 'user' })).toBe(false)
    expect(hasUnreadAnswer(null)).toBe(false)
  })
})

describe('isBlocked', () => {
  const now = Date.parse('2026-11-25T10:00:00.000Z')
  it('is blocked until the time given, for good on "infinity", and not at all without one', () => {
    expect(isBlocked({ ...CONVERSATION, blocked_until: '2026-11-25T11:00:00.000Z' }, now)).toBe(true)
    expect(isBlocked({ ...CONVERSATION, blocked_until: '2026-11-25T09:00:00.000Z' }, now)).toBe(false)
    expect(isBlocked({ ...CONVERSATION, blocked_until: 'infinity' }, now)).toBe(true)
    expect(isBlocked({ ...CONVERSATION, blocked_until: 'garbage' }, now)).toBe(false)
    expect(isBlocked(CONVERSATION, now)).toBe(false)
    expect(isBlocked(null, now)).toBe(false)
  })
})

describe('sendState', () => {
  const base = { text: 'hello', online: true, conversation: null, nowMs: Date.parse('2026-11-25T10:00:00.000Z') }
  it('allows a text of 1 to 2000 characters while online', () => {
    expect(sendState(base)).toEqual({ ok: true })
    expect(sendState({ ...base, text: 'x'.repeat(MAX_MESSAGE_LENGTH) })).toEqual({ ok: true })
  })

  it('refuses an empty, blank or too long text', () => {
    expect(sendState({ ...base, text: '' })).toEqual({ ok: false, reason: 'empty' })
    expect(sendState({ ...base, text: ' \n ' })).toEqual({ ok: false, reason: 'empty' })
    expect(sendState({ ...base, text: 'x'.repeat(MAX_MESSAGE_LENGTH + 1) })).toEqual({ ok: false, reason: 'too_long' })
  })

  it('never sends offline (nothing is queued), and says "blocked" before "offline"', () => {
    expect(sendState({ ...base, online: false })).toEqual({ ok: false, reason: 'offline' })
    const blocked = { ...CONVERSATION, blocked_until: '2026-11-25T11:00:00.000Z' }
    expect(sendState({ ...base, conversation: blocked })).toEqual({ ok: false, reason: 'blocked' })
    expect(sendState({ ...base, conversation: blocked, online: false })).toEqual({ ok: false, reason: 'blocked' })
  })
})

describe('classifySendError', () => {
  it('maps the server codes, and anything else to the network', () => {
    expect(classifySendError('SP001')).toBe('blocked')
    expect(classifySendError('SP002')).toBe('rate_limited')
    expect(classifySendError('SP003')).toBe('disabled')
    expect(classifySendError('22023')).toBe('invalid')
    expect(classifySendError('42501')).toBe('invalid')
    expect(classifySendError('')).toBe('network')
    expect(classifySendError(undefined)).toBe('network')
    expect(classifySendError('PGRST301')).toBe('network')
  })
})

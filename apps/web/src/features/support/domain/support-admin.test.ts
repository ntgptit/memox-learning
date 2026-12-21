import { describe, expect, it } from 'vitest'

import { blockUntil, countWaiting, parseAdminMessages, parseInboxRows, personName, statusOfFilter, toAgentEntries, type AdminMessage, type InboxRow } from './support-admin'

const ROW = { id: 'c1', user_id: 'u1', status: 'open', last_message_at: '2026-11-25T09:00:00Z', last_message_by: 'user', blocked_until: null, display_name: 'Lan', email_masked: 'l***@x.com', unread_count: 2, preview: 'hi' }

describe('parseInboxRows', () => {
  it('reads a row of the inbox', () => {
    expect(parseInboxRows([ROW])).toEqual([
      { id: 'c1', userId: 'u1', status: 'open', lastMessageAt: '2026-11-25T09:00:00Z', lastMessageBy: 'user', blockedUntil: null, displayName: 'Lan', emailMasked: 'l***@x.com', unreadCount: 2, preview: 'hi' },
    ])
  })

  it('leaves out what is not a row, or has an unknown status, and tolerates missing optional fields', () => {
    expect(parseInboxRows(null)).toEqual([])
    expect(parseInboxRows([null, 1, { id: 'x' }, { ...ROW, status: 'weird' }])).toEqual([])
    const [row] = parseInboxRows([{ id: 'c1', user_id: 'u1', status: 'closed', last_message_at: 'x' }])
    expect(row).toMatchObject({ displayName: null, preview: null, unreadCount: 0, emailMasked: '' })
  })
})

function message(id: string, kind: string, at: string, extra: Partial<AdminMessage> = {}): AdminMessage {
  return { id, conversationId: 'c1', senderKind: kind, senderId: null, senderName: null, body: `text ${id}`, systemEvent: null, hiddenAt: null, hiddenReason: null, createdAt: at, ...extra }
}

describe('parseAdminMessages and toAgentEntries', () => {
  it('parses the agent side of a message, with the reason it was hidden', () => {
    const [m] = parseAdminMessages([{ id: 'm1', conversation_id: 'c1', sender_kind: 'agent', sender_id: 'a1', sender_name: 'Mai', body: 'hi', system_event: null, hidden_at: 'x', hidden_reason: 'spam', created_at: '2026-11-25T09:00:00Z' }])
    expect(m).toMatchObject({ senderId: 'a1', hiddenReason: 'spam', senderName: 'Mai' })
  })

  it('puts the newest-first page in reading order, the person on one side and the team on the other', () => {
    const entries = toAgentEntries([message('b', 'agent', '2026-11-25T09:00:00Z'), message('a', 'user', '2026-11-25T08:00:00Z'), message('s', 'system', '2026-11-25T08:30:00Z', { body: null, systemEvent: 'received' })])
    expect(entries.map((entry) => [entry.id, entry.kind])).toEqual([['a', 'user'], ['s', 'system'], ['b', 'agent']])
  })

  it('keeps hidden messages and their reason, and drops a kind it does not know', () => {
    const entries = toAgentEntries([message('a', 'user', '2026-11-25T08:00:00Z', { hiddenAt: 'x', hiddenReason: 'spam' }), message('z', 'bot', '2026-11-25T09:00:00Z')])
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ hidden: true, hiddenReason: 'spam' })
  })
})

describe('inbox helpers', () => {
  it('maps the tab to the status asked of the server', () => {
    expect(statusOfFilter('open')).toBe('open')
    expect(statusOfFilter('closed')).toBe('closed')
    expect(statusOfFilter('all')).toBeNull()
  })

  it('counts only the conversations that wait for the team', () => {
    const rows = ['open', 'open', 'waiting_user', 'closed'].map((status, index) => ({ ...parseInboxRows([{ ...ROW, id: `c${index}`, status }])[0] })) as InboxRow[]
    expect(countWaiting(rows)).toBe(2)
  })

  it('ends a block a day or a week ahead, or for good', () => {
    const now = Date.parse('2026-11-25T10:00:00.000Z')
    expect(blockUntil('day', now)).toBe('2026-11-26T10:00:00.000Z')
    expect(blockUntil('week', now)).toBe('2026-12-02T10:00:00.000Z')
    expect(blockUntil('forever', now)).toBe('infinity')
  })

  it('names a person by display name, else the masked e-mail', () => {
    expect(personName({ displayName: 'Lan', emailMasked: 'l***@x.com' })).toBe('Lan')
    expect(personName({ displayName: null, emailMasked: 'l***@x.com' })).toBe('l***@x.com')
    expect(personName({ displayName: '', emailMasked: 'l***@x.com' })).toBe('l***@x.com')
  })
})

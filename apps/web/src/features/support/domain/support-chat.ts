export const MAX_MESSAGE_LENGTH = 2000

export interface SupportConversationRow {
  id: string
  user_id: string
  status: string
  last_message_at: string
  last_message_by: string
  user_read_at: string
  agent_read_at: string
  blocked_until: string | null
  closed_at: string | null
  updated_at: string
}

export interface SupportMessageRow {
  id: string
  conversation_id: string
  user_id: string
  sender_kind: string
  sender_name: string | null
  body: string | null
  system_event: string | null
  hidden_at: string | null
  created_at: string
}

export type SendFailure = 'blocked' | 'rate_limited' | 'disabled' | 'invalid' | 'network'

export interface PendingMessage {
  id: string
  body: string
  createdAt: number
  state: 'sending' | 'sent' | 'failed'
  failure: SendFailure | null
}

export type DeliveryState = 'sending' | 'sent' | 'seen' | 'failed'
export type SystemEvent = 'received' | 'closed' | 'reopened' | 'auto_closed'

export type ChatEntry =
  | { kind: 'own'; id: string; text: string; hidden: boolean; delivery: DeliveryState; failure: SendFailure | null; at: string | null }
  | { kind: 'team'; id: string; text: string | null; hidden: boolean; senderName: string | null; at: string }
  | { kind: 'system'; id: string; event: SystemEvent | 'unknown'; at: string }

const SYSTEM_EVENTS: readonly string[] = ['received', 'closed', 'reopened', 'auto_closed']

function byServerOrder(a: SupportMessageRow, b: SupportMessageRow): number {
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function buildTranscript(messages: readonly SupportMessageRow[], pending: readonly PendingMessage[], conversation: SupportConversationRow | null): ChatEntry[] {
  const entries: ChatEntry[] = [...messages].sort(byServerOrder).flatMap((row): ChatEntry[] => {
    const hidden = row.hidden_at !== null
    if (row.sender_kind === 'system') {
      return [{ kind: 'system', id: row.id, event: SYSTEM_EVENTS.includes(row.system_event ?? '') ? (row.system_event as SystemEvent) : 'unknown', at: row.created_at }]
    }
    if (row.sender_kind === 'agent') {
      return [{ kind: 'team', id: row.id, text: hidden ? null : row.body, hidden, senderName: row.sender_name, at: row.created_at }]
    }
    if (row.sender_kind === 'user') {
      const seen = conversation !== null && conversation.agent_read_at >= row.created_at
      return [{ kind: 'own', id: row.id, text: row.body ?? '', hidden, delivery: seen ? 'seen' : 'sent', failure: null, at: row.created_at }]
    }
    return []
  })
  const synced = new Set(messages.map((row) => row.id))
  const waiting = pending
    .filter((message) => !synced.has(message.id))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((message): ChatEntry => ({
      kind: 'own',
      id: message.id,
      text: message.body,
      hidden: false,
      delivery: message.state === 'failed' ? 'failed' : message.state === 'sent' ? 'sent' : 'sending',
      failure: message.failure,
      at: null,
    }))
  return [...entries, ...waiting]
}

export function newestMessageAt(messages: readonly SupportMessageRow[]): string | null {
  return messages.reduce<string | null>((newest, row) => (newest === null || row.created_at > newest ? row.created_at : newest), null)
}

export function hasUnreadAnswer(conversation: SupportConversationRow | null): boolean {
  return conversation !== null && conversation.last_message_by === 'agent' && conversation.user_read_at < conversation.last_message_at
}

export function isBlocked(conversation: SupportConversationRow | null, nowMs: number): boolean {
  const until = conversation?.blocked_until ?? null
  if (until === null) return false
  if (until === 'infinity') return true
  const time = Date.parse(until)
  return Number.isFinite(time) && time > nowMs
}

export type SendState = { ok: true } | { ok: false; reason: 'blocked' | 'offline' | 'empty' | 'too_long' }

export function sendState(input: { text: string; online: boolean; conversation: SupportConversationRow | null; nowMs: number }): SendState {
  if (isBlocked(input.conversation, input.nowMs)) return { ok: false, reason: 'blocked' }
  if (!input.online) return { ok: false, reason: 'offline' }
  const length = input.text.trim().length
  if (length < 1) return { ok: false, reason: 'empty' }
  if (length > MAX_MESSAGE_LENGTH) return { ok: false, reason: 'too_long' }
  return { ok: true }
}

export function classifySendError(code: string | undefined): SendFailure {
  switch (code) {
    case 'SP001':
      return 'blocked'
    case 'SP002':
      return 'rate_limited'
    case 'SP003':
      return 'disabled'
    case '22023':
    case '42501':
      return 'invalid'
    default:
      return 'network'
  }
}

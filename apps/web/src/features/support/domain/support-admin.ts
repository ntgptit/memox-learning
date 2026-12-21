export type ConversationStatus = 'open' | 'waiting_user' | 'closed'
export type InboxFilter = 'open' | 'all' | 'closed'

export interface InboxRow {
  id: string
  userId: string
  status: ConversationStatus
  lastMessageAt: string
  lastMessageBy: string
  blockedUntil: string | null
  displayName: string | null
  emailMasked: string
  unreadCount: number
  preview: string | null
}

export interface AdminMessage {
  id: string
  conversationId: string
  senderKind: string
  senderId: string | null
  senderName: string | null
  body: string | null
  systemEvent: string | null
  hiddenAt: string | null
  hiddenReason: string | null
  createdAt: string
}

export type AgentEntry =
  | { kind: 'user'; id: string; text: string; hidden: boolean; hiddenReason: string | null; at: string }
  | { kind: 'agent'; id: string; text: string; senderName: string | null; hidden: boolean; hiddenReason: string | null; at: string }
  | { kind: 'system'; id: string; event: string; at: string }

const STATUSES: readonly string[] = ['open', 'waiting_user', 'closed']

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null)

export function parseInboxRows(data: unknown): InboxRow[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((raw): InboxRow[] => {
    const row = raw as Record<string, unknown> | null
    const id = text(row?.id)
    const userId = text(row?.user_id)
    const status = text(row?.status)
    const lastMessageAt = text(row?.last_message_at)
    if (row === null || id === null || userId === null || status === null || !STATUSES.includes(status) || lastMessageAt === null) return []
    const unread = Number(row.unread_count)
    return [
      {
        id,
        userId,
        status: status as ConversationStatus,
        lastMessageAt,
        lastMessageBy: text(row.last_message_by) ?? 'user',
        blockedUntil: text(row.blocked_until),
        displayName: text(row.display_name),
        emailMasked: text(row.email_masked) ?? '',
        unreadCount: Number.isFinite(unread) ? unread : 0,
        preview: text(row.preview),
      },
    ]
  })
}

export function parseAdminMessages(data: unknown): AdminMessage[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((raw): AdminMessage[] => {
    const row = raw as Record<string, unknown> | null
    const id = text(row?.id)
    const createdAt = text(row?.created_at)
    if (row === null || id === null || createdAt === null) return []
    return [
      {
        id,
        conversationId: text(row.conversation_id) ?? '',
        senderKind: text(row.sender_kind) ?? 'user',
        senderId: text(row.sender_id),
        senderName: text(row.sender_name),
        body: text(row.body),
        systemEvent: text(row.system_event),
        hiddenAt: text(row.hidden_at),
        hiddenReason: text(row.hidden_reason),
        createdAt,
      },
    ]
  })
}

export function toAgentEntries(messages: readonly AdminMessage[]): AgentEntry[] {
  return [...messages]
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1))
    .flatMap((message): AgentEntry[] => {
      const hidden = message.hiddenAt !== null
      if (message.senderKind === 'system') return [{ kind: 'system', id: message.id, event: message.systemEvent ?? 'unknown', at: message.createdAt }]
      if (message.senderKind === 'agent') return [{ kind: 'agent', id: message.id, text: message.body ?? '', senderName: message.senderName, hidden, hiddenReason: message.hiddenReason, at: message.createdAt }]
      if (message.senderKind === 'user') return [{ kind: 'user', id: message.id, text: message.body ?? '', hidden, hiddenReason: message.hiddenReason, at: message.createdAt }]
      return []
    })
}

export function statusOfFilter(filter: InboxFilter): ConversationStatus | null {
  return filter === 'all' ? null : filter
}

export function countWaiting(rows: readonly InboxRow[]): number {
  return rows.filter((row) => row.status === 'open').length
}

export type BlockPeriod = 'day' | 'week' | 'forever'

export function blockUntil(period: BlockPeriod, nowMs: number): string {
  if (period === 'forever') return 'infinity'
  return new Date(nowMs + (period === 'day' ? 1 : 7) * 24 * 60 * 60 * 1000).toISOString()
}

export function personName(row: Pick<InboxRow, 'displayName' | 'emailMasked'>): string {
  return row.displayName !== null && row.displayName !== '' ? row.displayName : row.emailMasked
}

export const REASON_MAX_LENGTH = 500

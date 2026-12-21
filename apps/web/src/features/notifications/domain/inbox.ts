export const NOTIFICATION_CATEGORIES = ['class', 'org', 'exam', 'wallet', 'study', 'admin', 'support', 'story'] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export const BADGE_CAP = 9

export interface NotificationRow {
  id: string
  category: string
  kind: string
  actionable: number
  counts_badge: number
  payload: string
  ref_kind: string | null
  ref_id: string | null
  count: number
  created_at: string
  updated_at: string
  read_at: string | null
  resolved_at: string | null
  expires_at: string | null
}

export interface InboxItem {
  id: string
  category: string
  kind: string
  waiting: boolean
  countsBadge: boolean
  read: boolean
  payload: Readonly<Record<string, unknown>>
  refKind: string | null
  refId: string | null
  count: number
  createdAt: Date
  updatedAt: Date
}

export interface LocalMarks {
  readSeen: ReadonlyMap<string, number>
  readAllSeen: number | null
  openedSeen: number | null
}

export const NO_LOCAL_MARKS: LocalMarks = { readSeen: new Map(), readAllSeen: null, openedSeen: null }

export interface PendingMarkRow {
  op: string | null
  notification_id: string | null
  seen: string | null
}

function later(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.max(a, b)
}

export function marksFromPending(rows: readonly PendingMarkRow[]): LocalMarks {
  const readSeen = new Map<string, number>()
  let readAllSeen: number | null = null
  let openedSeen: number | null = null
  for (const row of rows) {
    const seen = row.seen === null ? Number.NaN : Date.parse(row.seen)
    if (Number.isNaN(seen)) continue
    if (row.op === 'read' && row.notification_id !== null) readSeen.set(row.notification_id, later(readSeen.get(row.notification_id) ?? null, seen) ?? seen)
    if (row.op === 'read_all') readAllSeen = later(readAllSeen, seen)
    if (row.op === 'opened') openedSeen = later(openedSeen, seen)
  }
  return readSeen.size === 0 && readAllSeen === null && openedSeen === null ? NO_LOCAL_MARKS : { readSeen, readAllSeen, openedSeen }
}

export function mergeMarks(a: LocalMarks, b: LocalMarks): LocalMarks {
  const readSeen = new Map(a.readSeen)
  for (const [id, seen] of b.readSeen) readSeen.set(id, later(readSeen.get(id) ?? null, seen) ?? seen)
  return { readSeen, readAllSeen: later(a.readAllSeen, b.readAllSeen), openedSeen: later(a.openedSeen, b.openedSeen) }
}

export function latestSeen(items: readonly InboxItem[]): Date | null {
  let latest: number | null = null
  for (const item of items) latest = later(latest, item.updatedAt.getTime())
  return latest === null ? null : new Date(latest)
}

export interface InboxGroups {
  waiting: InboxItem[]
  unread: InboxItem[]
  earlier: InboxItem[]
}

function parseDate(text: string | null): Date {
  const date = new Date(text ?? '')
  return Number.isNaN(date.getTime()) ? new Date(0) : date
}

function parsePayload(text: string): Readonly<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function toInboxItems(rows: readonly NotificationRow[], marks: LocalMarks = NO_LOCAL_MARKS, now: Date = new Date()): InboxItem[] {
  return rows.map((row) => {
    const expired = row.expires_at !== null && parseDate(row.expires_at).getTime() <= now.getTime()
    const waiting = row.actionable === 1 && row.resolved_at === null && !expired
    const updatedAt = parseDate(row.updated_at)
    const version = updatedAt.getTime()
    const readSeen = marks.readSeen.get(row.id)
    const readOne = readSeen !== undefined && version <= readSeen
    const readAll = marks.readAllSeen !== null && !waiting && version <= marks.readAllSeen
    return {
      id: row.id,
      category: row.category,
      kind: row.kind,
      waiting,
      countsBadge: row.counts_badge === 1,
      read: row.read_at !== null || readOne || readAll,
      payload: parsePayload(row.payload),
      refKind: row.ref_kind,
      refId: row.ref_id,
      count: row.count,
      createdAt: parseDate(row.created_at),
      updatedAt,
    }
  })
}

export function lastOpenedAt(syncedText: string | null, marks: LocalMarks = NO_LOCAL_MARKS): number {
  const synced = syncedText === null ? 0 : parseDate(syncedText).getTime()
  return Math.max(synced, marks.openedSeen ?? 0)
}

export function groupInbox(items: readonly InboxItem[]): InboxGroups {
  const groups: InboxGroups = { waiting: [], unread: [], earlier: [] }
  for (const item of items) {
    if (item.waiting) {
      groups.waiting.push(item)
      continue
    }
    if (item.read) {
      groups.earlier.push(item)
      continue
    }
    groups.unread.push(item)
  }
  return groups
}

export function filterByCategory(items: readonly InboxItem[], category: string | null): InboxItem[] {
  return category === null ? [...items] : items.filter((item) => item.category === category)
}

export function badgeCount(items: readonly InboxItem[], openedAt: number): number {
  let count = 0
  for (const item of items) {
    if (item.countsBadge && !item.read && item.updatedAt.getTime() > openedAt) count += 1
  }
  return count
}

export function badgeText(badge: { value: number; overflow: boolean }): string {
  return badge.overflow ? `${badge.value}+` : String(badge.value)
}

export function capBadge(count: number): { value: number; overflow: boolean } {
  return { value: Math.min(count, BADGE_CAP), overflow: count > BADGE_CAP }
}

export function filterCategories(items: readonly { category: string }[]): string[] {
  const staff = items.some((item) => item.category === 'admin')
  return NOTIFICATION_CATEGORIES.filter((category) => category !== 'admin' || staff)
}

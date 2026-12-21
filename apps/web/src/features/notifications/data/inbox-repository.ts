import { execute, queryAll, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { marksFromPending, type LocalMarks, type NotificationRow } from '../domain/inbox'
import { insertNotificationMark, selectNotificationState, selectNotifications, selectPendingNotificationMarks } from './statements'

export const INBOX_TABLES = ['notifications', 'notification_state'] as const

export interface InboxSnapshot {
  rows: NotificationRow[]
  lastOpenedAt: string | null
  pending: LocalMarks
}

export async function readInbox(database: Pick<SqlExecutor, 'getAll' | 'getOptional'>): Promise<InboxSnapshot> {
  const [rows, state, pending] = await Promise.all([
    queryAll(database, selectNotifications, []),
    queryOptional(database, selectNotificationState, []),
    queryAll(database, selectPendingNotificationMarks, []),
  ])
  return { rows, lastOpenedAt: state?.last_opened_at ?? null, pending: marksFromPending(pending) }
}

export type NotificationMark = { op: 'opened' | 'read_all'; at: Date; seen: Date | null } | { op: 'read'; notificationId: string; at: Date; seen: Date | null }

export async function recordMark(database: Pick<SqlExecutor, 'execute'>, mark: NotificationMark): Promise<void> {
  const notificationId = mark.op === 'read' ? mark.notificationId : null
  await execute(database, insertNotificationMark, [newId(), mark.op, notificationId, mark.at.toISOString(), mark.seen?.toISOString() ?? null])
}

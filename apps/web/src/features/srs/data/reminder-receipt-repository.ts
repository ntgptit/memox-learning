import { execute } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { insertReminderReceipt } from './statements'

export interface ReminderReceiptDeck {
  id: string
  name: string
  count: number
}

export interface ReminderReceipt {
  kind: 'delivered' | 'opened'
  at: Date
  ownerId?: string
  notificationId?: string
  triggerDueAt?: number
  slotAt?: number
  total?: number
  decks?: readonly ReminderReceiptDeck[]
}

export async function queueReminderReceipt(database: Pick<SqlExecutor, 'execute'>, receipt: ReminderReceipt): Promise<void> {
  await execute(database, insertReminderReceipt, [
    newId(),
    receipt.ownerId ?? null,
    receipt.kind,
    receipt.at.toISOString(),
    receipt.triggerDueAt ?? null,
    receipt.slotAt ?? null,
    receipt.notificationId ?? null,
    receipt.total ?? null,
    receipt.decks === undefined ? null : JSON.stringify(receipt.decks),
  ])
}

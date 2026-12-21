import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { queueReminderReceipt } from './reminder-receipt-repository'

const OWNER = '00000000-0000-4000-8000-0000000000aa'
const NOTIFICATION = '00000000-0000-4000-8000-0000000000bb'

function queued(database: SqliteTestDatabase) {
  return database.raw.prepare('SELECT data FROM ps_crud ORDER BY id').all() as { data: string }[]
}

describe('review reminder receipts (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  it('queues an Opened receipt for a reminder the person opened from the inbox or a web push', async () => {
    await queueReminderReceipt(database, { kind: 'opened', at: new Date('2026-12-18T08:00:00.000Z'), notificationId: NOTIFICATION })
    const rows = queued(database).map((row) => JSON.parse(row.data) as { type: string; data: Record<string, unknown> })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.type).toBe('srs_reminder_receipts_queue')
    expect(rows[0]?.data).toEqual({ owner_id: null, kind: 'opened', at: '2026-12-18T08:00:00.000Z', trigger_due_at: null, slot_at: null, notification_id: NOTIFICATION, total: null, decks: null })
  })

  it('queues a Delivered receipt of a device reminder with its owner, slot and decks', async () => {
    await queueReminderReceipt(database, {
      kind: 'delivered',
      at: new Date('2026-12-18T08:01:00.000Z'),
      ownerId: OWNER,
      triggerDueAt: 1_000,
      slotAt: 2_000,
      total: 3,
      decks: [{ id: 'd1', name: 'Từ vựng', count: 3 }],
    })
    const data = (JSON.parse(queued(database)[0]?.data ?? '{}') as { data: Record<string, unknown> }).data
    expect(data).toEqual({ owner_id: OWNER, kind: 'delivered', at: '2026-12-18T08:01:00.000Z', trigger_due_at: 1_000, slot_at: 2_000, notification_id: null, total: 3, decks: '[{"id":"d1","name":"Từ vựng","count":3}]' })
  })
})

import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { pendingCrud } from '../../../../tests/pending-crud'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { NO_LOCAL_MARKS } from '../domain/inbox'

import { readInbox, recordMark } from './inbox-repository'

const OWNER = '00000000-0000-4000-8000-0000000000aa'

function insertNotification(database: SqliteTestDatabase, id: string, updatedAt: string, extra: Record<string, unknown> = {}) {
  const row = {
    id,
    recipient_id: OWNER,
    category: 'class',
    kind: 'class.assignment_new',
    actionable: 0,
    counts_badge: 1,
    payload: '{}',
    ref_kind: null,
    ref_id: null,
    dedupe_key: null,
    count: 1,
    created_at: updatedAt,
    updated_at: updatedAt,
    read_at: null,
    resolved_at: null,
    expires_at: null,
    ...extra,
  }
  const columns = Object.keys(row)
  database.raw
    .prepare(`INSERT INTO notifications (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
    .run(...(Object.values(row) as (string | number | null)[]))
}

describe('notification inbox (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  it('reads an empty inbox before anything arrived', async () => {
    expect(await readInbox(database)).toEqual({ rows: [], lastOpenedAt: null, pending: NO_LOCAL_MARKS })
  })

  it('reads the rows newest change first, with the time the inbox was last opened', async () => {
    insertNotification(database, 'old', '2026-11-20T08:00:00.000Z')
    insertNotification(database, 'new', '2026-11-20T10:00:00.000Z')
    insertNotification(database, 'mid', '2026-11-20T09:00:00.000Z')
    database.raw.prepare('INSERT INTO notification_state (id, owner_id, last_opened_at) VALUES (?, ?, ?)').run(OWNER, OWNER, '2026-11-20T09:30:00.000Z')
    const inbox = await readInbox(database)
    expect(inbox.rows.map((row) => row.id)).toEqual(['new', 'mid', 'old'])
    expect(inbox.lastOpenedAt).toBe('2026-11-20T09:30:00.000Z')
  })

  it('queues a mark for each thing the person did, with the notification only for a read and the version seen', async () => {
    await recordMark(database, { op: 'opened', at: new Date('2026-11-20T09:00:00.000Z'), seen: new Date('2026-11-20T08:00:00.000Z') })
    await recordMark(database, { op: 'read', notificationId: 'n1', at: new Date('2026-11-20T09:01:00.000Z'), seen: new Date('2026-11-20T08:30:00.000Z') })
    await recordMark(database, { op: 'read_all', at: new Date('2026-11-20T09:02:00.000Z'), seen: null })
    expect(pendingCrud(database, 'notification_marks').map((entry) => entry.data)).toEqual([
      { op: 'opened', notification_id: null, at: '2026-11-20T09:00:00.000Z', seen: '2026-11-20T08:00:00.000Z' },
      { op: 'read', notification_id: 'n1', at: '2026-11-20T09:01:00.000Z', seen: '2026-11-20T08:30:00.000Z' },
      { op: 'read_all', notification_id: null, at: '2026-11-20T09:02:00.000Z', seen: null },
    ])
  })

  it('reads back the marks still waiting in the upload queue', async () => {
    await recordMark(database, { op: 'read', notificationId: 'n1', at: new Date('2026-11-20T09:01:00.000Z'), seen: new Date('2026-11-20T08:30:00.000Z') })
    database.raw.prepare('INSERT INTO ps_crud (tx_id, data) VALUES (?, ?)').run(1, JSON.stringify({ op: 'PUT', type: 'cards', id: 'c1', data: { op: 'read' } }))
    database.raw
      .prepare('INSERT INTO ps_crud (tx_id, data) VALUES (?, ?)')
      .run(2, JSON.stringify({ op: 'PUT', type: 'ebook_chapter_revisions', id: 'eb1', data: { note: '"notification_marks"', body: 'x'.repeat(20000) } }))
    const { pending } = await readInbox(database)
    expect([...pending.readSeen]).toEqual([['n1', Date.parse('2026-11-20T08:30:00.000Z')]])
  })
})

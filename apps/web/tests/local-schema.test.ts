import { describe, expect, it } from 'vitest'

import { localSchemaSql } from './local-schema'
import { pendingCrud } from './pending-crud'
import { SqliteTestDatabase } from './sqlite-test-database'

describe('local schema for tests', () => {
  it('keeps nothing locally for an insert-only table and queues a PUT, like PowerSync', async () => {
    const database = new SqliteTestDatabase(localSchemaSql(['notification_marks']))
    await database.execute('INSERT INTO notification_marks (id, op, notification_id, at) VALUES (?, ?, ?, ?)', ['m1', 'read', 'n1', '2026-12-18T01:00:00.000Z'])
    expect(database.raw.prepare('SELECT COUNT(*) AS n FROM notification_marks').get()).toEqual({ n: 0 })
    expect(pendingCrud(database, 'notification_marks')).toEqual([
      { op: 'PUT', id: 'm1', data: { op: 'read', notification_id: 'n1', at: '2026-12-18T01:00:00.000Z', seen: null } },
    ])
  })

  it('keeps an ordinary table as a table', async () => {
    const database = new SqliteTestDatabase(localSchemaSql(['notifications']))
    await database.execute("INSERT INTO notifications (id, kind) VALUES ('n1', 'support.reply')")
    expect(database.raw.prepare('SELECT COUNT(*) AS n FROM notifications').get()).toEqual({ n: 1 })
    expect(pendingCrud(database, 'notifications')).toEqual([])
  })
})

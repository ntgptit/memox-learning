import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { pendingCrud } from '../../../../tests/pending-crud'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { PAGE_SIZE, readSupportChat, recordRead } from './support-repository'

const USER = '00000000-0000-4000-8000-0000000000bb'

function insertMessage(database: SqliteTestDatabase, id: string, createdAt: string, extra: Record<string, unknown> = {}) {
  const row = { id, conversation_id: 'c1', user_id: USER, sender_kind: 'user', sender_name: null, body: `text ${id}`, system_event: null, hidden_at: null, created_at: createdAt, ...extra }
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO support_messages (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...(Object.values(row) as (string | number | null)[]))
}

describe('support chat (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  it('reads an empty chat before the first message', async () => {
    expect(await readSupportChat(database)).toEqual({ conversation: null, messages: [], hasOlder: false })
  })

  it('reads the conversation and its messages oldest first', async () => {
    database.raw
      .prepare('INSERT INTO support_conversations (id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run('c1', USER, 'open', '2026-11-25T09:00:00.000Z', 'user', '1970-01-01T00:00:00.000Z', '1970-01-01T00:00:00.000Z', null, null, '2026-11-25T09:00:00.000Z')
    insertMessage(database, 'b', '2026-11-25T09:00:00.000Z')
    insertMessage(database, 'a', '2026-11-25T08:00:00.000Z')
    const chat = await readSupportChat(database)
    expect(chat.conversation).toMatchObject({ id: 'c1', status: 'open', blocked_until: null })
    expect(chat.messages.map((row) => row.id)).toEqual(['a', 'b'])
    expect(chat.hasOlder).toBe(false)
  })

  it('reads only the newest messages, and says when older ones exist', async () => {
    for (let index = 0; index < 5; index += 1) insertMessage(database, `m${index}`, `2026-11-25T08:0${index}:00.000Z`)
    const page = await readSupportChat(database, 3)
    expect(page.messages.map((row) => row.id)).toEqual(['m2', 'm3', 'm4'])
    expect(page.hasOlder).toBe(true)
    expect((await readSupportChat(database, 5)).hasOlder).toBe(false)
    expect(PAGE_SIZE).toBeGreaterThan(0)
  })

  it('queues a read mark with the server time of the newest message shown', async () => {
    await recordRead(database, '2026-11-25T09:00:00.000Z')
    expect(pendingCrud(database, 'support_marks').map((entry) => entry.data)).toEqual([{ op: 'read', through: '2026-11-25T09:00:00.000Z' }])
  })
})

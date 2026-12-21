import type { SqliteTestDatabase } from './sqlite-test-database'

export interface PendingCrudEntry {
  op: string
  id: string
  data: Record<string, unknown>
}

export function pendingCrud(database: Pick<SqliteTestDatabase, 'raw'>, table: string): PendingCrudEntry[] {
  const rows = database.raw.prepare("SELECT data FROM ps_crud WHERE json_extract(data, '$.type') = ? ORDER BY id").all(table) as { data: string }[]
  return rows.map((row) => {
    const entry = JSON.parse(row.data) as { op: string; id: string; data?: Record<string, unknown> }
    return { op: entry.op, id: entry.id, data: entry.data ?? {} }
  })
}

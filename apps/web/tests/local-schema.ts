import { appSchema } from '@/infrastructure/powersync/schema'

const CRUD_QUEUE = 'CREATE TABLE IF NOT EXISTS ps_crud (id INTEGER PRIMARY KEY AUTOINCREMENT, tx_id INTEGER, data TEXT);'

type SchemaTable = (typeof appSchema.tables)[number]

function insertOnlySql(table: SchemaTable): string {
  const names = table.columns.map((column) => column.name)
  const nullColumns = ['NULL AS "id"', ...names.map((name) => `NULL AS "${name}"`)].join(', ')
  const data = names.map((name) => `'${name}', NEW."${name}"`).join(', ')
  return [
    `CREATE VIEW "${table.name}" AS SELECT ${nullColumns} WHERE 0;`,
    `CREATE TRIGGER "${table.name}__insert" INSTEAD OF INSERT ON "${table.name}" BEGIN`,
    `  INSERT INTO ps_crud (tx_id, data) VALUES (1, json_object('op', 'PUT', 'type', '${table.name}', 'id', NEW."id", 'data', json_object(${data})));`,
    'END;',
  ].join('\n')
}

/**
 * Tables matching the PowerSync client schema exactly (same tables, same columns, implicit text id), so repository tests run
 * against the shape the app really uses. An insert-only table keeps nothing locally: like PowerSync, an insert only queues a
 * PUT in ps_crud, so a test cannot read back what the app cannot read back.
 */
export function localSchemaSql(tableNames?: readonly string[]): string {
  const wanted = tableNames === undefined ? null : new Set(tableNames)
  const tables = appSchema.tables
    .filter((table) => wanted === null || wanted.has(table.name))
    .map((table) => {
      if (table.insertOnly) return insertOnlySql(table)
      const columns = table.columns.map((column) => `"${column.name}" ${column.type}`)
      return `CREATE TABLE "${table.name}" ("id" TEXT PRIMARY KEY, ${columns.join(', ')});`
    })
  return [CRUD_QUEUE, ...tables].join('\n')
}

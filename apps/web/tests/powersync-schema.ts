import { appSchema } from '@/infrastructure/powersync/schema'

import { localSchemaSql } from './local-schema'

type SchemaTable = (typeof appSchema.tables)[number]

function jsonColumn(name: string, type: string | undefined): string {
  return `CAST(json_extract(data, '$.${name}') AS ${type ?? 'TEXT'})`
}

function viewSql(table: SchemaTable): string {
  const stored = `ps_data__${table.name}`
  const types = new Map(table.columns.map((column) => [column.name, column.type]))
  const names = ['id', ...types.keys()].map((name) => `"${name}"`).join(', ')
  const values = ['id', ...table.columns.map((column) => jsonColumn(column.name, column.type))].join(', ')
  const indexes = table.indexes.map((index) => {
    const terms = index.columns.map((column) => `${jsonColumn(column.name, types.get(column.name))} ${column.ascending === false ? 'DESC' : 'ASC'}`)
    return `CREATE INDEX "${stored}__${index.name}" ON "${stored}"(${terms.join(', ')});`
  })
  return [`CREATE TABLE "${stored}" (id TEXT PRIMARY KEY NOT NULL, data TEXT);`, ...indexes, `CREATE VIEW "${table.name}"(${names}) AS SELECT ${values} FROM "${stored}";`].join('\n')
}

export function powersyncSchemaSql(): string {
  const insertOnly = appSchema.tables.filter((table) => table.insertOnly).map((table) => table.name)
  const views = appSchema.tables.filter((table) => !table.insertOnly).map(viewSql)
  return [localSchemaSql(insertOnly), ...views].join('\n')
}

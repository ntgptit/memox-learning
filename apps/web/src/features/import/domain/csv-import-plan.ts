import { columnCount, defaultColumns, readTable, withColumn, type ColumnMap, type TableError, type TableFormat } from '@/shared/lib/table-format'

export const MAX_IMPORT_ROWS = 5000

export type ColumnChoice = number | null

export interface SideMapping {
  text: ColumnChoice
}

export interface ColumnMapping {
  first: SideMapping
  second: SideMapping
}

export interface ImportedSide {
  text: string
}

export interface ImportedCard {
  first: ImportedSide
  second: ImportedSide
}

export type ImportPlan =
  | { ok: true; cards: ImportedCard[]; skippedRows: number; readRows: number }
  | { ok: false; error: 'noRows' | 'noTextColumn' | 'sameTextColumn' | 'tooManyRows'; readRows: number }

const LEARNER_FORMAT: TableFormat<'first' | 'second'> = { fields: ['first', 'second'], required: ['first', 'second'], maxRows: MAX_IMPORT_ROWS }

const ERROR_OF: Readonly<Record<TableError, Extract<ImportPlan, { ok: false }>['error']>> = {
  noRows: 'noRows',
  tooManyRows: 'tooManyRows',
  missingColumn: 'noTextColumn',
  sharedColumn: 'sameTextColumn',
}

const columnsOf = (mapping: ColumnMapping): ColumnMap<SideName> => ({ first: mapping.first.text, second: mapping.second.text })
const mappingOf = (columns: ColumnMap<SideName>): ColumnMapping => ({ first: { text: columns.first }, second: { text: columns.second } })

export function buildImportPlan(rows: readonly (readonly string[])[], mapping: ColumnMapping): ImportPlan {
  const readRows = rows.length
  const read = readTable(LEARNER_FORMAT, rows, columnsOf(mapping))
  if (!read.ok) return { ok: false, error: ERROR_OF[read.error], readRows }
  const cards = read.rows.filter((row) => row.missing.length === 0).map((row) => ({ first: { text: row.values.first }, second: { text: row.values.second } }))
  return { ok: true, cards, skippedRows: readRows - cards.length, readRows }
}

export { columnCount }

export function defaultMapping(columns: number): ColumnMapping {
  return mappingOf(defaultColumns(LEARNER_FORMAT, columns))
}

export type SideName = 'first' | 'second'

export function withSideColumn(mapping: ColumnMapping, side: SideName, column: ColumnChoice): ColumnMapping {
  return mappingOf(withColumn(columnsOf(mapping), side, column))
}

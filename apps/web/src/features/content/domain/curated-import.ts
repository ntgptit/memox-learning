import { defaultColumns, readTable, withColumn, type ColumnMap, type TableError, type TableFormat } from '@/shared/lib/table-format'

export const MAX_IMPORT_CARDS = 5000

export type ImportField =
  | 'firstText'
  | 'secondText'
  | 'firstTranscription'
  | 'firstExample'
  | 'firstNote'
  | 'secondTranscription'
  | 'secondExample'
  | 'secondNote'

export const REQUIRED_FIELDS = ['firstText', 'secondText'] as const satisfies readonly ImportField[]
export const OPTIONAL_FIELDS: readonly ImportField[] = ['firstTranscription', 'firstExample', 'firstNote', 'secondTranscription', 'secondExample', 'secondNote']

export type FieldMapping = ColumnMap<ImportField>

export interface ImportCard {
  firstText: string
  firstTranscription: string
  firstExample: string
  firstNote: string
  secondText: string
  secondTranscription: string
  secondExample: string
  secondNote: string
}

export type RowProblem = 'firstText' | 'secondText' | 'tooLong'

export interface RowError {
  row: number
  problems: readonly RowProblem[]
}

export type ImportPreview =
  | { ok: true; cards: ImportCard[]; errors: RowError[]; blankRows: number; totalRows: number }
  | { ok: false; error: 'noRows' | 'tooManyRows' | 'noTextColumn' | 'sameTextColumn' }

const CURATED_FORMAT: TableFormat<ImportField, (typeof REQUIRED_FIELDS)[number]> = {
  fields: [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS],
  required: REQUIRED_FIELDS,
  maxLength: { firstText: 500, secondText: 500, firstTranscription: 500, secondTranscription: 500, firstExample: 1000, secondExample: 1000, firstNote: 1000, secondNote: 1000 },
  maxRows: MAX_IMPORT_CARDS,
}

const ERROR_OF: Readonly<Record<TableError, Extract<ImportPreview, { ok: false }>['error']>> = {
  noRows: 'noRows',
  tooManyRows: 'tooManyRows',
  missingColumn: 'noTextColumn',
  sharedColumn: 'sameTextColumn',
}

export function defaultFieldMapping(columns: number): FieldMapping {
  return defaultColumns(CURATED_FORMAT, columns)
}

export function withFieldColumn(mapping: FieldMapping, field: ImportField, column: number | null): FieldMapping {
  return withColumn(mapping, field, column)
}

export function buildCuratedImport(rows: readonly (readonly string[])[], mapping: FieldMapping, headerRow: boolean): ImportPreview {
  const offset = headerRow ? 1 : 0
  const body = rows.slice(offset)
  const read = readTable(CURATED_FORMAT, body, mapping)
  if (!read.ok) return { ok: false, error: ERROR_OF[read.error] }

  const cards: ImportCard[] = []
  const errors: RowError[] = []
  let blankRows = 0
  for (const row of read.rows) {
    if (row.blank) {
      blankRows += 1
      continue
    }
    const problems: RowProblem[] = [...row.missing]
    if (row.tooLong.length > 0) problems.push('tooLong')
    if (problems.length > 0) {
      errors.push({ row: row.index + offset + 1, problems })
      continue
    }
    cards.push(row.values)
  }
  return { ok: true, cards, errors, blankRows, totalRows: body.length }
}

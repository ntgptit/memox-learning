export interface TableFormat<Field extends string, Required extends Field = Field> {
  readonly fields: readonly Field[]
  readonly required: readonly Required[]
  readonly maxLength?: Readonly<Partial<Record<Field, number>>>
  readonly maxRows: number
}

export type ColumnMap<Field extends string> = Readonly<Record<Field, number | null>>

export type TableError = 'noRows' | 'tooManyRows' | 'missingColumn' | 'sharedColumn'

export interface TableRow<Field extends string, Required extends Field = Field> {
  readonly index: number
  readonly values: Readonly<Record<Field, string>>
  readonly blank: boolean
  readonly missing: readonly Required[]
  readonly tooLong: readonly Field[]
}

export type TableRead<Field extends string, Required extends Field = Field> = { ok: true; rows: TableRow<Field, Required>[] } | { ok: false; error: TableError }

export function columnCount(rows: readonly (readonly string[])[]): number {
  return rows.reduce((widest, row) => Math.max(widest, row.length), 0)
}

export function defaultColumns<Field extends string, Required extends Field>(format: TableFormat<Field, Required>, columns: number): ColumnMap<Field> {
  const map = Object.fromEntries(format.fields.map((field) => [field, null])) as Record<Field, number | null>
  format.required.forEach((field, index) => {
    if (index < columns) map[field] = index
  })
  return map
}

export function withColumn<Field extends string>(map: ColumnMap<Field>, field: Field, column: number | null): ColumnMap<Field> {
  const next = { ...map } as Record<Field, number | null>
  if (column !== null) {
    for (const other of Object.keys(next) as Field[]) if (next[other] === column) next[other] = null
  }
  next[field] = column
  return next
}

export function readTable<Field extends string, Required extends Field>(
  format: TableFormat<Field, Required>,
  rows: readonly (readonly string[])[],
  map: ColumnMap<Field>,
): TableRead<Field, Required> {
  if (rows.length === 0) return { ok: false, error: 'noRows' }
  if (rows.length > format.maxRows) return { ok: false, error: 'tooManyRows' }
  const requiredColumns = format.required.map((field) => map[field])
  if (requiredColumns.some((column) => column === null)) return { ok: false, error: 'missingColumn' }
  if (new Set(requiredColumns).size !== requiredColumns.length) return { ok: false, error: 'sharedColumn' }
  return { ok: true, rows: rows.map((row, index) => readRow(format, row, map, index)) }
}

function readRow<Field extends string, Required extends Field>(
  format: TableFormat<Field, Required>,
  row: readonly string[],
  map: ColumnMap<Field>,
  index: number,
): TableRow<Field, Required> {
  const values = {} as Record<Field, string>
  for (const field of format.fields) {
    const column = map[field]
    values[field] = column === null ? '' : (row[column] ?? '').trim()
  }
  return {
    index,
    values,
    blank: format.fields.every((field) => values[field] === ''),
    missing: format.required.filter((field) => values[field] === ''),
    tooLong: format.fields.filter((field) => {
      const limit = format.maxLength?.[field]
      return limit !== undefined && values[field].length > limit
    }),
  }
}

export interface TableWriter<Column extends string, Item> {
  readonly columns: readonly Column[]
  readonly cell: { readonly [C in Column]: (item: Item) => string }
}

export function writeTable<Column extends string, Item>(
  writer: TableWriter<Column, Item>,
  chosen: readonly Column[],
  labels: Readonly<{ [C in Column]: string }>,
  items: readonly Item[],
): string[][] {
  const columns = writer.columns.filter((column) => chosen.includes(column))
  return [columns.map((column) => labels[column]), ...items.map((item) => columns.map((column) => writer.cell[column](item)))]
}

import { DECK_NAME_MAX_LENGTH, deckNameLength } from '@/features/catalogue'

import { buildImportPlan, MAX_IMPORT_ROWS, withSideColumn, type ColumnMapping, type ImportPlan } from '../domain/csv-import-plan'
import { ExcelHierarchyError, parseExcelHierarchyRows, type ExcelHierarchy } from '../domain/excel-hierarchy'

export { MAX_IMPORT_ROWS }

export type ImportStep = 'data' | 'columns' | 'deck'

export type ColumnRole = 'first' | 'second' | 'skip'

export interface HierarchyResult {
  tree: ExcelHierarchy | null
  error: ExcelHierarchyError | null
}

export type ImportProblem =
  | { kind: 'noRows' | 'noTextColumn' | 'sameTextColumn' | 'noCards' }
  | { kind: 'tooManyRows'; rows: number }
  | { kind: 'hierarchy'; row: number; reason: string }

export function nameFromFile(fileName: string): string {
  return [...fileName.trim().replace(/\.[^.]*$/, '').trim()].slice(0, DECK_NAME_MAX_LENGTH).join('').trim()
}

export function isExcelFile(fileName: string): boolean {
  return /\.xlsx?$/i.test(fileName.trim())
}

export function looksHierarchical(rows: readonly (readonly string[])[]): boolean {
  return rows.some((row) => row.some((cell) => /^[*#]/.test(cell.trim())))
}

export function columnRole(mapping: ColumnMapping, index: number): ColumnRole {
  if (mapping.first.text === index) return 'first'
  if (mapping.second.text === index) return 'second'
  return 'skip'
}

export function withColumnRole(mapping: ColumnMapping, index: number, role: ColumnRole): ColumnMapping {
  if (role !== 'skip') return withSideColumn(mapping, role, index)
  const current = columnRole(mapping, index)
  return current === 'skip' ? mapping : withSideColumn(mapping, current, null)
}

function checkNames(tree: ExcelHierarchy): ExcelHierarchy {
  const tooLong = tree.categories.find((category) => deckNameLength(category.firstName) > DECK_NAME_MAX_LENGTH || deckNameLength(category.secondName) > DECK_NAME_MAX_LENGTH)
  if (tooLong !== undefined) throw new ExcelHierarchyError(tooLong.row, 'nameTooLong')
  return tree
}

export function hierarchyOf(input: { rows: readonly (readonly string[])[]; mapping: ColumnMapping; rootName: string; fileError: Error | null }): HierarchyResult {
  try {
    if (input.fileError !== null) throw input.fileError
    const cell = (row: readonly string[], column: number | null) => (column === null ? '' : (row[column] ?? ''))
    const pairs = input.rows.map((row) => [cell(row, input.mapping.first.text), cell(row, input.mapping.second.text)])
    return { tree: checkNames(parseExcelHierarchyRows(pairs, { firstName: input.rootName, secondName: '' })), error: null }
  } catch (error) {
    return { tree: null, error: error instanceof ExcelHierarchyError ? error : new ExcelHierarchyError(0, 'invalid') }
  }
}

export function importProblem(input: { rows: readonly (readonly string[])[]; mapping: ColumnMapping; hierarchy: HierarchyResult | null; plan?: ImportPlan }): ImportProblem | null {
  const { hierarchy } = input
  if (hierarchy?.error) return { kind: 'hierarchy', row: hierarchy.error.row, reason: hierarchy.error.reason }
  const plan = input.plan ?? buildImportPlan(input.rows, input.mapping)
  if (!plan.ok) return plan.error === 'tooManyRows' ? { kind: 'tooManyRows', rows: plan.readRows } : { kind: plan.error }
  if (hierarchy === null && plan.cards.length === 0) return { kind: 'noCards' }
  return null
}

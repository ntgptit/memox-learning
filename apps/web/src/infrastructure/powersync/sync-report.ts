import downloadedSql from './sql/count-downloaded-rows-by-table.sql?raw'
import pendingSql from './sql/count-pending-uploads-by-table.sql?raw'
import { defineStatement, queryAll, type SqlReader } from './sql-statement'
import { takeUploadTally, type UploadTally } from './upload-tally'

const countDownloadedRows = defineStatement<[], { table_name: string; row_count: number }>(downloadedSql)
const countPendingByTable = defineStatement<[], { table_name: string | null; pending: number }>(pendingSql)

export type TableSyncState = Readonly<{
  table: string
  onDevice: number
  uploaded: number
  waiting: number
  rejected: number
  codes: readonly string[]
}>

export function isTableUpToDate(state: TableSyncState): boolean {
  return state.waiting === 0 && state.rejected === 0
}

export function tableSyncStates(
  tables: readonly string[],
  onDevice: ReadonlyMap<string, number>,
  waiting: ReadonlyMap<string, number>,
  tally: UploadTally,
): TableSyncState[] {
  return tables.map((table) => ({
    table,
    onDevice: onDevice.get(table) ?? 0,
    uploaded: tally.uploaded.get(table) ?? 0,
    waiting: waiting.get(table) ?? 0,
    rejected: tally.rejected.get(table)?.count ?? 0,
    codes: tally.rejected.get(table)?.codes ?? [],
  }))
}

const LEGEND = 'rows on device · ↑ uploaded since the last report · wait: still queued · rej: refused by the server'

function describeTable(state: TableSyncState, nameWidth: number, countWidth: number): string {
  const facts = [String(state.onDevice).padStart(countWidth)]
  if (state.uploaded > 0) facts.push(`↑${state.uploaded}`)
  if (state.waiting > 0) facts.push(`wait ${state.waiting}`)
  if (state.rejected > 0) facts.push(`rej ${state.rejected}`)
  return `${isTableUpToDate(state) ? '✓' : '✗'} ${state.table.padEnd(nameWidth)} ${facts.join(' ')}`
}

export function formatSyncReport(states: readonly TableSyncState[]): { message: string; details: string } {
  const upToDate = states.filter(isTableUpToDate).length
  const summary = `${upToDate}/${states.length} tables up to date`
  const nameWidth = Math.max(0, ...states.map((state) => state.table.length))
  const countWidth = Math.max(0, ...states.map((state) => String(state.onDevice).length))
  const refused = states.filter((state) => state.codes.length > 0).map((state) => `${state.table} ${state.codes.join(', ')}`)
  const lines = [summary, LEGEND, ...states.map((state) => describeTable(state, nameWidth, countWidth))]
  if (refused.length > 0) lines.push(`refused: ${refused.join('; ')}`)
  return { message: `sync succeeded: ${summary}`, details: lines.join('\n') }
}

export async function readSyncReport(database: Pick<SqlReader, 'getAll'> & object, tables: readonly string[]): Promise<{ message: string; details: string }> {
  const [downloaded, pending] = await Promise.all([queryAll(database, countDownloadedRows, []), queryAll(database, countPendingByTable, [])])
  const onDevice = new Map(downloaded.map((row) => [row.table_name, row.row_count]))
  const waiting = new Map(pending.filter((row) => row.table_name !== null).map((row) => [row.table_name as string, row.pending]))
  return formatSyncReport(tableSyncStates(tables, onDevice, waiting, takeUploadTally(database)))
}

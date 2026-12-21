import Papa from 'papaparse'

export class SpreadsheetReadError extends Error {
  readonly reason = 'unreadable'

  constructor() {
    super('unreadable')
    this.name = 'SpreadsheetReadError'
  }
}

function cellText(cell: unknown): string {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10)
  if (typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean') return String(cell)
  return ''
}

export function rowsToTabSeparated(rows: readonly (readonly unknown[])[]): string {
  return Papa.unparse(
    rows.map((row) => row.map(cellText)),
    { delimiter: '\t', newline: '\n' },
  )
}

export function isXlsxBytes(bytes: ArrayBuffer): boolean {
  const view = new Uint8Array(bytes)
  return view[0] === 0x50 && view[1] === 0x4b
}

export function isXlsBytes(bytes: ArrayBuffer): boolean {
  const view = new Uint8Array(bytes)
  return view[0] === 0xd0 && view[1] === 0xcf && view[2] === 0x11 && view[3] === 0xe0
}

export async function readXlsxAsText(bytes: ArrayBuffer): Promise<string> {
  try {
    if (isXlsxBytes(bytes)) {
      const { readSheet } = await import('read-excel-file/universal')
      return rowsToTabSeparated(await readSheet(bytes))
    }
    if (isXlsBytes(bytes)) return await readXlsAsText(bytes)
  } catch {
    throw new SpreadsheetReadError()
  }
  throw new SpreadsheetReadError()
}

async function readXlsAsText(bytes: ArrayBuffer): Promise<string> {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(new Uint8Array(bytes), { type: 'array', cellDates: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0] ?? '']
  if (sheet === undefined) throw new SpreadsheetReadError()
  return rowsToTabSeparated(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: null }))
}

export interface WorkbookSheet {
  sheetCount: number
  hasFormula: boolean
  rows: string[][]
}

export async function readWorkbookSheet(bytes: ArrayBuffer): Promise<WorkbookSheet> {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(bytes, { type: 'array', cellDates: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0] ?? '']
  if (sheet === undefined) return { sheetCount: workbook.SheetNames.length, hasFormula: false, rows: [] }
  const hasFormula = Object.entries(sheet).some(([address, cell]) => !address.startsWith('!') && typeof cell === 'object' && cell !== null && 'f' in cell)
  const rows = XLSX.utils
    .sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: true, defval: '' })
    .map((row) => row.map((cell) => (cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? ''))))
  return { sheetCount: workbook.SheetNames.length, hasFormula, rows }
}

export async function writeWorkbook(rows: readonly (readonly string[])[], sheetName: string): Promise<ArrayBuffer> {
  const XLSX = await import('xlsx')
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows.map((row) => [...row])), sheetName)
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

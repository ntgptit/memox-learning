import { decodeCsvBytes } from './csv-decode'
import { parseCsv } from './csv-parse'
import { isXlsBytes, isXlsxBytes, readXlsxAsText } from './read-spreadsheet'

export async function readImportRows(file: File): Promise<string[][]> {
  const bytes = await file.arrayBuffer()
  const text = isXlsxBytes(bytes) || isXlsBytes(bytes) ? await readXlsxAsText(bytes) : decodeCsvBytes(bytes)
  return parseCsv(text).rows
}

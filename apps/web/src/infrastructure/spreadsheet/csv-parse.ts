import Papa from 'papaparse'

export type CsvDelimiter = ',' | ';' | '\t'

export interface CsvTable {
  rows: string[][]
  delimiter: CsvDelimiter
}

const GUESS_ROWS = 10

function splitShare(input: string, delimiter: CsvDelimiter): number {
  const rows = Papa.parse<string[]>(input, { delimiter, preview: GUESS_ROWS, skipEmptyLines: true }).data
  return rows.length === 0 ? 0 : rows.filter((row) => row.length >= 2).length / rows.length
}

function guessDelimiter(input: string): CsvDelimiter {
  let best: CsvDelimiter = ','
  let bestShare = 0
  for (const delimiter of ['\t', ',', ';'] as const) {
    const share = splitShare(input, delimiter)
    if (share > bestShare) {
      best = delimiter
      bestShare = share
    }
  }
  return best
}

export function parseCsv(input: string): CsvTable {
  const delimiter = guessDelimiter(input)
  const rows = Papa.parse<string[]>(input, { delimiter, skipEmptyLines: false }).data
  const last = rows[rows.length - 1]
  if (rows.length > 0 && last !== undefined && last.length === 1 && last[0] === '' && /[\r\n]$/.test(input)) rows.pop()
  return { rows, delimiter }
}

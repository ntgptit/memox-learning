import Papa from 'papaparse'

const BYTE_ORDER_MARK = '﻿'

export function toCsvText(rows: readonly (readonly string[])[]): string {
  return BYTE_ORDER_MARK + Papa.unparse(rows.map((row) => [...row]), { delimiter: ',', newline: '\r\n' })
}

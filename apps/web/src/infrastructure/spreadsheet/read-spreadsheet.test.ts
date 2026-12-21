import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseCsv } from './csv-parse'

import { isXlsBytes, isXlsxBytes, readXlsxAsText, rowsToTabSeparated, SpreadsheetReadError } from './read-spreadsheet'

function fixture(name = 'words.xlsx'): ArrayBuffer {
  const file = readFileSync(join(__dirname, '../../../tests/fixtures', name))
  const buffer = new ArrayBuffer(file.byteLength)
  new Uint8Array(buffer).set(file)
  return buffer
}

describe('rowsToTabSeparated', () => {
  it('writes cells as text, empty for blanks, and quotes a cell that holds a tab or a line break', () => {
    const text = rowsToTabSeparated([
      ['a', 2026, null, true],
      ['two\tlines', 'x\ny', new Date('2026-03-04T00:00:00Z')],
    ])
    expect(parseCsv(text).rows).toEqual([
      ['a', '2026', '', 'true'],
      ['two\tlines', 'x\ny', '2026-03-04'],
    ])
  })
})

describe('readXlsxAsText', () => {
  it('reads the first sheet of an .xlsx workbook into rows the CSV import understands', async () => {
    const table = parseCsv(await readXlsxAsText(fixture()))
    expect(table.delimiter).toBe('\t')
    expect(table.rows).toEqual([
      ['English', 'Vietnamese', 'Note'],
      ['harvest', 'mùa gặt', '2026'],
      ['meadow, field', 'đồng cỏ', ''],
      ['two\tlines', 'mùa gặt', ''],
    ])
  })

  it('reads the first sheet of an old .xls workbook the same way', async () => {
    const table = parseCsv(await readXlsxAsText(fixture('words.xls')))
    expect(table.delimiter).toBe('\t')
    expect(table.rows).toEqual([
      ['English', 'Vietnamese', 'Note'],
      ['harvest', 'mùa gặt', '2026'],
      ['meadow, field', 'đồng cỏ', ''],
      ['two\tlines', 'mùa gặt', ''],
    ])
  })

  it('refuses a file that is not a workbook', async () => {
    const text = new TextEncoder().encode('a,b\n1,2').buffer
    await expect(readXlsxAsText(text)).rejects.toBeInstanceOf(SpreadsheetReadError)
  })

  it('recognises a zip archive by its signature', () => {
    expect(isXlsxBytes(fixture())).toBe(true)
    expect(isXlsxBytes(new Uint8Array([1, 2, 3]).buffer)).toBe(false)
    expect(isXlsBytes(fixture('words.xls'))).toBe(true)
    expect(isXlsBytes(fixture())).toBe(false)
  })
})

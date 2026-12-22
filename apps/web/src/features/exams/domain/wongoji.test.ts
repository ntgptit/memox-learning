import { describe, expect, it } from 'vitest'

import { layoutWongoji, WONGOJI_COLS, wongojiCellCount, wongojiGraphemes, writingZone } from './wongoji'

const TARGET = { minChars: 10, maxChars: 30 }
const rowText = (row: readonly { text: string }[]) => row.map((cell) => cell.text || '_').join('')

describe('layoutWongoji', () => {
  it('indents each paragraph, gives spaces a cell and pads every row to 20 cells', () => {
    const sheet = layoutWongoji('저는 학생이다.\n오늘은 비가 온다.', TARGET)
    expect(sheet.rows).toHaveLength(2)
    expect(sheet.rows.every((row) => row.length === WONGOJI_COLS)).toBe(true)
    expect(sheet.rows[0]?.[0]).toEqual({ text: '', kind: 'indent' })
    expect(rowText(sheet.rows[0] ?? []).startsWith('_저는 학생이다.')).toBe(true)
    expect(sheet.rows[0]?.[3]).toEqual({ text: ' ', kind: 'space' })
    expect(rowText(sheet.rows[1] ?? []).startsWith('_오늘은 비가 온다.')).toBe(true)
    expect(sheet).toMatchObject({ charCount: 20, paragraphCount: 2, zone: 'optimal', minChars: 10, maxChars: 30 })
  })

  it('wraps at 20 cells, drops a space that would start a row and keeps a period in the last cell', () => {
    const nineteen = '가'.repeat(19)
    const wrapped = layoutWongoji(`${nineteen} 나`, TARGET)
    expect(rowText(wrapped.rows[1] ?? []).startsWith('나')).toBe(true)
    const period = layoutWongoji(`${nineteen}.`, TARGET)
    expect(period.rows).toHaveLength(1)
    expect(period.rows[0]?.[19]).toEqual({ text: '가.', kind: 'char' })
  })

  it('puts two digits or small letters in one cell and joins Windows line breaks', () => {
    const sheet = layoutWongoji('2026년 abc\r\n끝', TARGET)
    expect(sheet.rows[0]?.slice(1, 4).map((cell) => cell.text)).toEqual(['20', '26', '년'])
    expect(sheet.rows[0]?.slice(5, 7).map((cell) => cell.text)).toEqual(['ab', 'c'])
    expect(sheet.paragraphCount).toBe(2)
    expect(sheet.charCount).toBe(9)
  })

  it('counts the cells used on the sheet: indents and single spaces in, padding out', () => {
    expect(wongojiCellCount('가 나\r\n다')).toBe(6)
    expect(wongojiCellCount('가나          ')).toBe(3)
    expect(wongojiCellCount('가          나')).toBe(4)
    expect(wongojiCellCount('가\n\n\n나')).toBe(4)
    expect(wongojiCellCount('   ')).toBe(0)
  })

  it('numbers each row with the cells used so far, ending on the counted length', () => {
    const sheet = layoutWongoji(`${'가'.repeat(25)}\n나다`, TARGET)
    expect(sheet.rowEnds).toEqual([20, 26, 29])
    expect(sheet.charCount).toBe(29)
  })

  it('grades the length zone from the prompt', () => {
    expect(writingZone(0, TARGET)).toBe('short')
    expect(writingZone(9, TARGET)).toBe('short')
    expect(writingZone(10, TARGET)).toBe('optimal')
    expect(writingZone(31, TARGET)).toBe('over')
    expect(layoutWongoji('', TARGET)).toMatchObject({ rows: [], charCount: 0, zone: 'short' })
  })
})

describe('원고지 punctuation', () => {
  const cellsAt = (body: string) => layoutWongoji(body, TARGET).rows.map((row) => row.map((cell) => cell.text))

  it('moves an opening quote or bracket out of the last cell to the next row', () => {
    for (const open of ['“', '‘', '「', '(', '"']) {
      const rows = cellsAt(`${'가'.repeat(17)} ${open}나`)
      expect(rows[0]?.[19]).toBe('')
      expect(rows[1]?.slice(0, 2)).toEqual([open, '나'])
    }
  })

  it('moves two opening marks together', () => {
    const rows = cellsAt(`${'가'.repeat(17)}“‘나`)
    expect(rows[0]?.slice(18)).toEqual(['', ''])
    expect(rows[1]?.slice(0, 3)).toEqual(['“', '‘', '나'])
  })

  it('puts a period or comma and its closing quote in one cell, other marks in their own', () => {
    expect(cellsAt('“가.”')[0]?.slice(1, 5)).toEqual(['“', '가', '.”', ''])
    expect(cellsAt('“가?”')[0]?.slice(1, 6)).toEqual(['“', '가', '?', '”', ''])
  })

  it('keeps closing marks that find the row full in its last cell', () => {
    expect(cellsAt(`“${'가'.repeat(18)}.”`)).toHaveLength(1)
    expect(cellsAt(`“${'가'.repeat(17)}?”`)).toHaveLength(1)
    expect(cellsAt(`“${'가'.repeat(17)}?”`)[0]?.[19]).toBe('?”')
  })

  it('does not start a row with a mark typed after a space', () => {
    const rows = cellsAt(`${'가'.repeat(19)} .나`)
    expect(rows[0]?.[19]).toBe('가.')
    expect(rows[1]?.[0]).toBe('나')
  })

  it('gives three typed dots one cell and six dots two', () => {
    expect(cellsAt('가...')[0]?.slice(1, 4)).toEqual(['가', '...', ''])
    expect(cellsAt('가......')[0]?.slice(1, 5)).toEqual(['가', '...', '...', ''])
  })

  it('reads a straight quote as opening only at the start of a quoted part, even when one is missing', () => {
    const rows = cellsAt(`"${'가'.repeat(16)} "나`)
    expect(rows[1]?.slice(0, 2)).toEqual(['"', '나'])
    expect(cellsAt('"가')[0]?.slice(1, 3)).toEqual(['"', '가'])
  })

  it('holds the sheet rules for any text', () => {
    const alphabet = ['가', '나', '다', ' ', ' ', '.', ',', '?', '!', '“', '”', '‘', '’', '"', "'", '(', ')', '…', '1', '2', 'a', 'B', '\n', '👍🏽']
    let seed = 7
    const next = () => {
      seed = (seed * 48271) % 2147483647
      return seed
    }
    for (let round = 0; round < 400; round += 1) {
      const body = Array.from({ length: next() % 90 }, () => alphabet[next() % alphabet.length]).join('')
      const sheet = layoutWongoji(body, TARGET)
      expect(sheet.rows.flat().map((cell) => cell.text).join('').replace(/\s/g, '')).toBe(body.replace(/\s/g, ''))
      expect(sheet.charCount).toBe(sheet.rowEnds.at(-1) ?? 0)
      for (const row of sheet.rows) {
        expect(row).toHaveLength(WONGOJI_COLS)
        expect(row[0]?.text).not.toBe(' ')
        if (row[0]?.kind !== 'indent') expect(row[0]?.text).not.toMatch(/^[.,?!”’)…]/u)
        expect(row[WONGOJI_COLS - 1]?.text).not.toMatch(/^[“‘(]$/u)
      }
    }
  })
})

describe('wongoji graphemes', () => {
  it('keeps a combining mark, a decomposed syllable and an emoji sequence in one cell each', () => {
    const decomposed = '한'
    expect(wongojiGraphemes(`é${decomposed}👍🏽`)).toEqual(['é', decomposed, '👍🏽'])
    const sheet = layoutWongoji(`가q́나`, TARGET)
    expect(sheet.rows[0]?.slice(1, 5).map((cell) => cell.text)).toEqual(['가', 'q́', '나', ''])
  })
})

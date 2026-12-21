import { describe, expect, it } from 'vitest'

import { layoutWongoji, WONGOJI_COLS, wongojiGraphemes, writingCharCount, writingZone } from './wongoji'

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
    expect(sheet).toMatchObject({ charCount: 18, paragraphCount: 2, zone: 'optimal', minChars: 10, maxChars: 30 })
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
    expect(sheet.charCount).toBe(10)
  })

  it('counts like the server (no line breaks) and grades the length zone from the prompt', () => {
    expect(writingCharCount('가 나\r\n다')).toBe(4)
    expect(writingZone(0, TARGET)).toBe('short')
    expect(writingZone(9, TARGET)).toBe('short')
    expect(writingZone(10, TARGET)).toBe('optimal')
    expect(writingZone(31, TARGET)).toBe('over')
    expect(layoutWongoji('', TARGET)).toMatchObject({ rows: [], charCount: 0, zone: 'short' })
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

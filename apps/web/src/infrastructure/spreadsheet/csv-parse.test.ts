import { describe, expect, it } from 'vitest'

import { parseCsv } from './csv-parse'

describe('parseCsv', () => {
  it('reads rows and cells, with LF, CRLF and CR line ends and no final line end', () => {
    expect(parseCsv('a,b\nc,d').rows).toEqual([['a', 'b'], ['c', 'd']])
    expect(parseCsv('a,b\r\nc,d\r\n').rows).toEqual([['a', 'b'], ['c', 'd']])
    expect(parseCsv('a,b\rc,d').rows).toEqual([['a', 'b'], ['c', 'd']])
  })

  it('keeps a blank line in the middle as a row of one empty cell, and drops the end of the text', () => {
    expect(parseCsv('a,b\n\nc,d\n').rows).toEqual([['a', 'b'], [''], ['c', 'd']])
    expect(parseCsv('').rows).toEqual([])
    expect(parseCsv('\n').rows).toEqual([['']])
  })

  it('handles quoted cells: separators, line breaks and doubled quotes inside', () => {
    const table = parseCsv('"harvest, crop","say ""hi""",\n"two\nlines",x,y')
    expect(table.rows).toEqual([['harvest, crop', 'say "hi"', ''], ['two\nlines', 'x', 'y']])
  })

  it('keeps empty cells and a trailing separator', () => {
    expect(parseCsv('a,,c,\n,b').rows).toEqual([['a', '', 'c', ''], ['', 'b']])
  })

  it('drops a UTF-8 byte order mark and keeps Vietnamese text as it is', () => {
    expect(parseCsv('﻿harvest,mùa gặt').rows).toEqual([['harvest', 'mùa gặt']])
  })

  it('guesses the separator from the first line: semicolon, tab, or comma by default', () => {
    expect(parseCsv('a;b;c\nd;e;f')).toEqual({ rows: [['a', 'b', 'c'], ['d', 'e', 'f']], delimiter: ';' })
    expect(parseCsv('a\tb\nc\td').delimiter).toBe('\t')
    expect(parseCsv('single\nword').delimiter).toBe(',')
    expect(parseCsv('"a, b";c;d\ne;f;g').delimiter).toBe(';')
  })

  it('guesses the separator of short texts too: two lines, one line, a final line end', () => {
    expect(parseCsv('harvest\tmùa gặt\nmeadow\tđồng cỏ\n')).toEqual({ rows: [['harvest', 'mùa gặt'], ['meadow', 'đồng cỏ']], delimiter: '\t' })
    expect(parseCsv('a\tb').delimiter).toBe('\t')
    expect(parseCsv('a;b\nc;d\n').delimiter).toBe(';')
    expect(parseCsv('a,b\nc,d\n').delimiter).toBe(',')
  })

  it('prefers the tab when the cells hold commas, and the comma when a few cells hold semicolons', () => {
    expect(parseCsv('meadow, field\tđồng cỏ\nharvest, crop\tmùa gặt').rows).toEqual([['meadow, field', 'đồng cỏ'], ['harvest, crop', 'mùa gặt']])
    expect(parseCsv('harvest,mùa gặt; thu hoạch\nmeadow,đồng cỏ\nstream,suối').delimiter).toBe(',')
  })

  it('keeps a quote that is not at the start of a cell as plain text', () => {
    expect(parseCsv('5" pipe,x').rows).toEqual([['5" pipe', 'x']])
  })
})

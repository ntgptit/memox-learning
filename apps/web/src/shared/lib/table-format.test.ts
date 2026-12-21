import { describe, expect, it } from 'vitest'

import { columnCount, defaultColumns, readTable, withColumn, writeTable, type TableFormat, type TableWriter } from './table-format'

type Field = 'word' | 'meaning' | 'note'

const FORMAT: TableFormat<Field> = { fields: ['word', 'meaning', 'note'], required: ['word', 'meaning'], maxLength: { note: 5 }, maxRows: 4 }

describe('table format: mapping', () => {
  it('counts the widest row', () => {
    expect(columnCount([['a'], ['a', 'b', 'c'], []])).toBe(3)
    expect(columnCount([])).toBe(0)
  })

  it('gives the required fields the first columns, in order, when they exist', () => {
    expect(defaultColumns(FORMAT, 3)).toEqual({ word: 0, meaning: 1, note: null })
    expect(defaultColumns(FORMAT, 1)).toEqual({ word: 0, meaning: null, note: null })
    expect(defaultColumns(FORMAT, 0)).toEqual({ word: null, meaning: null, note: null })
  })

  it('lets a column feed one field only', () => {
    const map = defaultColumns(FORMAT, 3)
    expect(withColumn(map, 'note', 0)).toEqual({ word: null, meaning: 1, note: 0 })
    expect(withColumn(map, 'meaning', null)).toEqual({ word: 0, meaning: null, note: null })
    expect(map).toEqual({ word: 0, meaning: 1, note: null })
  })
})

describe('table format: reading', () => {
  const map = { word: 0, meaning: 1, note: 2 }

  it('refuses a table without rows, with too many rows, or a mapping that misses or shares a required column, in that order', () => {
    expect(readTable(FORMAT, [], map)).toEqual({ ok: false, error: 'noRows' })
    expect(readTable(FORMAT, [['a'], ['b'], ['c'], ['d'], ['e']], { word: null, meaning: null, note: null })).toEqual({ ok: false, error: 'tooManyRows' })
    expect(readTable(FORMAT, [['a']], { word: 0, meaning: null, note: null })).toEqual({ ok: false, error: 'missingColumn' })
    expect(readTable(FORMAT, [['a']], { word: 0, meaning: 0, note: null })).toEqual({ ok: false, error: 'sharedColumn' })
  })

  it('trims each cell and reports what is blank, missing or too long per row', () => {
    const read = readTable(FORMAT, [[' cat ', 'mèo', ''], ['', '', '  '], ['dog', '', 'too long'], ['fish']], map)
    expect(read.ok && read.rows).toEqual([
      { index: 0, values: { word: 'cat', meaning: 'mèo', note: '' }, blank: false, missing: [], tooLong: [] },
      { index: 1, values: { word: '', meaning: '', note: '' }, blank: true, missing: ['word', 'meaning'], tooLong: [] },
      { index: 2, values: { word: 'dog', meaning: '', note: 'too long' }, blank: false, missing: ['meaning'], tooLong: ['note'] },
      { index: 3, values: { word: 'fish', meaning: '', note: '' }, blank: false, missing: ['meaning'], tooLong: [] },
    ])
  })

  it('reads nothing for a field without a column', () => {
    const read = readTable(FORMAT, [['a', 'b', 'c']], { word: 0, meaning: 1, note: null })
    expect(read.ok && read.rows[0]?.values).toEqual({ word: 'a', meaning: 'b', note: '' })
  })
})

describe('table format: writing', () => {
  const WRITER: TableWriter<Field, { w: string; m: string; n: string | null }> = {
    columns: ['word', 'meaning', 'note'],
    cell: { word: (r) => r.w, meaning: (r) => r.m, note: (r) => r.n ?? '' },
  }
  const labels = { word: 'Word', meaning: 'Meaning', note: 'Note' }

  it('writes a header and the chosen columns in the writer order, whatever order they were chosen in', () => {
    expect(writeTable(WRITER, ['note', 'word'], labels, [{ w: 'cat', m: 'mèo', n: null }])).toEqual([
      ['Word', 'Note'],
      ['cat', ''],
    ])
  })

  it('writes only the header when there is no record', () => {
    expect(writeTable(WRITER, ['word', 'meaning'], labels, [])).toEqual([['Word', 'Meaning']])
  })
})

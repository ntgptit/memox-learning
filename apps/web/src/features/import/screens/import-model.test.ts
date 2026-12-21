import { describe, expect, it } from 'vitest'

import { defaultMapping } from '../domain/csv-import-plan'
import { columnRole, hierarchyOf, importProblem, isExcelFile, looksHierarchical, nameFromFile, withColumnRole } from './import-model'

describe('nameFromFile', () => {
  it('drops the extension and trims', () => {
    expect(nameFromFile(' an-vat.csv')).toBe('an-vat')
    expect(nameFromFile('words.list.xlsx')).toBe('words.list')
  })
  it('cuts a long name to the deck name limit', () => {
    expect([...nameFromFile(`${'a'.repeat(300)}.csv`)].length).toBeLessThanOrEqual(255)
  })
})

describe('isExcelFile', () => {
  it('knows .xlsx and .xls, in any case', () => {
    expect(isExcelFile('a.XLSX')).toBe(true)
    expect(isExcelFile('a.xls')).toBe(true)
    expect(isExcelFile('a.csv')).toBe(false)
  })
})

describe('looksHierarchical', () => {
  it('is true when a cell starts with # or *', () => {
    expect(looksHierarchical([['# Root', ''], ['a', 'b']])).toBe(true)
    expect(looksHierarchical([[' * child', '']])).toBe(true)
    expect(looksHierarchical([['a', 'b']])).toBe(false)
  })
})

describe('column roles', () => {
  const start = defaultMapping(3)

  it('reads the role of each column from the mapping', () => {
    expect([0, 1, 2].map((index) => columnRole(start, index))).toEqual(['first', 'second', 'skip'])
  })

  it('moves a side to another column; the column it left is skipped', () => {
    const next = withColumnRole(start, 2, 'second')
    expect([0, 1, 2].map((index) => columnRole(next, index))).toEqual(['first', 'skip', 'second'])
  })

  it('takes a column from the other side when it is chosen for this side', () => {
    const next = withColumnRole(start, 1, 'first')
    expect([0, 1, 2].map((index) => columnRole(next, index))).toEqual(['skip', 'first', 'skip'])
  })

  it('skips a column', () => {
    const next = withColumnRole(start, 0, 'skip')
    expect(next.first.text).toBeNull()
    expect(next.second.text).toBe(1)
  })
})

describe('importProblem', () => {
  const rows = [
    ['a', 'b'],
    ['c', ''],
  ]

  it('is null for a plan with cards', () => {
    expect(importProblem({ rows, mapping: defaultMapping(2), hierarchy: null })).toBeNull()
  })

  it('names what is wrong with the columns', () => {
    expect(importProblem({ rows, mapping: withColumnRole(defaultMapping(2), 0, 'skip'), hierarchy: null })).toEqual({ kind: 'noTextColumn' })
  })

  it('is noCards when no row has both words', () => {
    expect(importProblem({ rows: [['a', '']], mapping: defaultMapping(2), hierarchy: null })).toEqual({ kind: 'noCards' })
  })

  it('carries the row count over the limit', () => {
    const many = Array.from({ length: 5001 }, () => ['a', 'b'])
    expect(importProblem({ rows: many, mapping: defaultMapping(2), hierarchy: null })).toEqual({ kind: 'tooManyRows', rows: 5001 })
  })

  it('reports a broken hierarchy on its row', () => {
    const hierarchy = hierarchyOf({ rows: [['** deep', 'sâu']], mapping: defaultMapping(2), rootName: 'Gốc', fileError: null })
    expect(importProblem({ rows, mapping: defaultMapping(2), hierarchy })).toMatchObject({ kind: 'hierarchy', row: expect.any(Number) })
  })
})

describe('hierarchyOf', () => {
  it('builds the tree under an implicit root named after the deck', () => {
    const result = hierarchyOf({
      rows: [
        ['*Fruit', '*Quả'],
        ['apple', 'táo'],
      ],
      mapping: defaultMapping(2),
      rootName: 'Gốc',
      fileError: null,
    })
    expect(result.error).toBeNull()
    expect(result.tree?.categories[0]?.firstName).toBe('Gốc')
    expect(result.tree?.cards).toHaveLength(1)
  })

  it('passes on the error of the workbook', () => {
    const fileError = new Error('sheets')
    const result = hierarchyOf({ rows: [], mapping: defaultMapping(2), rootName: 'Gốc', fileError })
    expect(result.tree).toBeNull()
    expect(result.error).not.toBeNull()
  })

  it('refuses a deck name over the limit on its row', () => {
    const result = hierarchyOf({ rows: [[`*${'a'.repeat(300)}`, ''], ['x', 'y']], mapping: defaultMapping(2), rootName: 'Gốc', fileError: null })
    expect(result.error?.reason).toBe('nameTooLong')
  })
})

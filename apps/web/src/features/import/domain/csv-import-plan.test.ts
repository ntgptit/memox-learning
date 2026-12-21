import { describe, expect, it } from 'vitest'

import { buildImportPlan, columnCount, defaultMapping, MAX_IMPORT_ROWS, withSideColumn } from './csv-import-plan'

const two = defaultMapping(2)

describe('buildImportPlan', () => {
  it('makes one card per row with both words, trimmed, and counts the rows it skips (BR-TRF-01)', () => {
    const plan = buildImportPlan(
      [
        ['  harvest ', ' mùa gặt'],
        ['meadow', ''],
        ['', 'đồng cỏ'],
        [''],
        ['stream', 'suối'],
      ],
      two,
    )
    expect(plan).toEqual({
      ok: true,
      readRows: 5,
      skippedRows: 3,
      cards: [
        { first: { text: 'harvest' }, second: { text: 'mùa gặt' } },
        { first: { text: 'stream' }, second: { text: 'suối' } },
      ],
    })
  })

  it('imports only the two words and ignores every other column', () => {
    const plan = buildImportPlan([['harvest', '/ˈhɑːvɪst/', 'mùa gặt', 'vụ mùa năm nay', 'noun'], ['meadow', ' ', 'đồng cỏ']], { first: { text: 0 }, second: { text: 2 } })
    expect(plan.ok && plan.cards).toEqual([
      { first: { text: 'harvest' }, second: { text: 'mùa gặt' } },
      { first: { text: 'meadow' }, second: { text: 'đồng cỏ' } },
    ])
  })

  it('keeps duplicates, like Lexilize (BR-TRF-02)', () => {
    const plan = buildImportPlan([['a', 'b'], ['a', 'b']], two)
    expect(plan.ok && plan.cards).toHaveLength(2)
  })

  it('refuses nothing to read, a missing or shared word column, and too many rows', () => {
    expect(buildImportPlan([], two)).toEqual({ ok: false, error: 'noRows', readRows: 0 })
    expect(buildImportPlan([['a', 'b']], { ...two, second: { text: null } })).toMatchObject({ error: 'noTextColumn' })
    expect(buildImportPlan([['a', 'b']], { ...two, second: { ...two.second, text: 0 } })).toMatchObject({ error: 'sameTextColumn' })
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => ['a', 'b'])
    expect(buildImportPlan(many, two)).toMatchObject({ ok: false, error: 'tooManyRows', readRows: MAX_IMPORT_ROWS + 1 })
    expect(buildImportPlan(many.slice(0, MAX_IMPORT_ROWS), two)).toMatchObject({ ok: true })
  })

  it('ignores a column that a short row does not have', () => {
    const plan = buildImportPlan([['only one cell']], two)
    expect(plan).toMatchObject({ ok: true, skippedRows: 1 })
  })
})

describe('column helpers', () => {
  it('counts the widest row, and maps the first two columns to the two words by default', () => {
    expect(columnCount([['a'], ['a', 'b', 'c'], []])).toBe(3)
    expect(columnCount([])).toBe(0)
    expect(defaultMapping(3).first.text).toBe(0)
    expect(defaultMapping(3).second.text).toBe(1)
    expect(defaultMapping(1).second.text).toBeNull()
    expect(defaultMapping(0).first.text).toBeNull()
  })
})

describe('choosing a column for a side', () => {
  it('sets the column of one side and leaves the other as it is', () => {
    const next = withSideColumn(defaultMapping(4), 'second', 3)
    expect(next).toEqual({ first: { text: 0 }, second: { text: 3 } })
  })

  it('takes a column from the side that held it: that side goes back to not chosen', () => {
    const next = withSideColumn(defaultMapping(3), 'first', 1)
    expect(next).toEqual({ first: { text: 1 }, second: { text: null } })
  })

  it('clears a side with null and never changes the mapping it was given', () => {
    const before = defaultMapping(2)
    const next = withSideColumn(before, 'first', null)
    expect(next.first.text).toBeNull()
    expect(before.first.text).toBe(0)
  })

  it('never lets the two sides share a column, whatever the sequence of changes', () => {
    let mapping = defaultMapping(4)
    for (const [side, column] of [['first', 3], ['second', 3], ['first', 1], ['second', 1], ['first', 2], ['second', null], ['second', 2]] as const) {
      mapping = withSideColumn(mapping, side, column)
      const { first, second } = mapping
      if (first.text !== null && second.text !== null) expect(first.text).not.toBe(second.text)
    }
  })
})

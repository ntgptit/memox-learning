import { describe, expect, it } from 'vitest'

import { buildCuratedImport, defaultFieldMapping, MAX_IMPORT_CARDS, withFieldColumn } from './curated-import'

const mapping = defaultFieldMapping(2)

describe('defaultFieldMapping and withFieldColumn', () => {
  it('maps the first two columns to the two texts', () => {
    expect(mapping.firstText).toBe(0)
    expect(mapping.secondText).toBe(1)
    expect(defaultFieldMapping(1).secondText).toBeNull()
    expect(defaultFieldMapping(0).firstText).toBeNull()
  })

  it('lets a column feed one field only, taking it from the field that held it', () => {
    const next = withFieldColumn(mapping, 'firstExample', 1)
    expect(next.firstExample).toBe(1)
    expect(next.secondText).toBeNull()
    expect(withFieldColumn(next, 'firstExample', null).firstExample).toBeNull()
  })
})

describe('buildCuratedImport', () => {
  it('reads cards, trimming cells, and skips a header row', () => {
    const preview = buildCuratedImport([['word', 'meaning'], [' hello ', 'xin chào'], ['goodbye', 'tạm biệt']], mapping, true)
    expect(preview).toMatchObject({ ok: true, totalRows: 2, blankRows: 0, errors: [] })
    if (preview.ok) expect(preview.cards.map((card) => [card.firstText, card.secondText])).toEqual([['hello', 'xin chào'], ['goodbye', 'tạm biệt']])
  })

  it('numbers an error by its line in the file, header included', () => {
    const preview = buildCuratedImport([['word', 'meaning'], ['hello', 'xin chào'], ['lonely', ''], ['', 'chỉ có nghĩa']], mapping, true)
    if (!preview.ok) throw new Error('expected ok')
    expect(preview.cards).toHaveLength(1)
    expect(preview.errors).toEqual([{ row: 3, problems: ['secondText'] }, { row: 4, problems: ['firstText'] }])
    const noHeader = buildCuratedImport([['hello', 'xin chào'], ['lonely', '']], mapping, false)
    if (noHeader.ok) expect(noHeader.errors).toEqual([{ row: 2, problems: ['secondText'] }])
  })

  it('skips blank rows silently and counts them', () => {
    const preview = buildCuratedImport([['hello', 'xin chào'], ['', ''], ['  ', ' ']], mapping, false)
    expect(preview).toMatchObject({ ok: true, blankRows: 2, errors: [] })
  })

  it('imports the optional columns when mapped', () => {
    const wide = withFieldColumn(withFieldColumn(defaultFieldMapping(4), 'firstExample', 2), 'secondNote', 3)
    const preview = buildCuratedImport([['hello', 'xin chào', 'Hello!', 'informal']], wide, false)
    if (!preview.ok) throw new Error('expected ok')
    expect(preview.cards[0]).toMatchObject({ firstExample: 'Hello!', secondNote: 'informal' })
  })

  it('flags a cell over its limit', () => {
    const preview = buildCuratedImport([['x'.repeat(501), 'ok']], mapping, false)
    if (!preview.ok) throw new Error('expected ok')
    expect(preview.errors).toEqual([{ row: 1, problems: ['tooLong'] }])
  })

  it('refuses an empty file, a missing or shared text column, and too many rows', () => {
    expect(buildCuratedImport([['word', 'meaning']], mapping, true)).toEqual({ ok: false, error: 'noRows' })
    expect(buildCuratedImport([['a', 'b']], defaultFieldMapping(1), false)).toEqual({ ok: false, error: 'noTextColumn' })
    expect(buildCuratedImport([['a', 'b']], { ...mapping, secondText: 0 }, false)).toEqual({ ok: false, error: 'sameTextColumn' })
    const many = Array.from({ length: MAX_IMPORT_CARDS + 1 }, () => ['a', 'b'])
    expect(buildCuratedImport(many, mapping, false)).toEqual({ ok: false, error: 'tooManyRows' })
  })
})

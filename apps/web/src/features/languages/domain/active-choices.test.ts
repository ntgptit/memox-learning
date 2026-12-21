import { describe, expect, it } from 'vitest'

import { activeChoices } from './active-choices'

const rows = [
  { id: 1, is_active: 1 },
  { id: 2, is_active: 0 },
  { id: 3, is_active: null },
  { id: '4', is_active: false },
  { id: 5, is_active: true },
]

describe('activeChoices', () => {
  it('drops the rows that are stopped', () => {
    expect(activeChoices(rows, new Set()).map((row) => row.id)).toEqual([1, 3, 5])
  })

  it('keeps a stopped row the record already carries', () => {
    expect(activeChoices(rows, new Set(['2', '4'])).map((row) => row.id)).toEqual([1, 2, 3, '4', 5])
  })

  it('treats a row without the column as active (device not synced yet)', () => {
    expect(activeChoices([{ id: 7 }], new Set())).toEqual([{ id: 7 }])
  })
})

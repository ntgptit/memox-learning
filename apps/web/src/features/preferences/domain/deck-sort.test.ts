import { describe, expect, it } from 'vitest'

import { isDeckSort } from './deck-sort'

describe('deck sort', () => {
  it('recognises only a known key with a known direction', () => {
    expect(isDeckSort({ key: 'created', direction: 'desc' })).toBe(true)
    expect(isDeckSort({ key: 'size', direction: 'desc' })).toBe(false)
    expect(isDeckSort({ key: 'name', direction: 'up' })).toBe(false)
    expect(isDeckSort('name')).toBe(false)
    expect(isDeckSort(null)).toBe(false)
  })
})

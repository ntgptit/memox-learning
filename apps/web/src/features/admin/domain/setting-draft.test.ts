import { describe, expect, it } from 'vitest'

import { draftOf, parseDraft } from './setting-draft'

describe('parseDraft', () => {
  it('keeps a string as typed, empty included', () => {
    expect(parseDraft('string', '')).toBe('')
    expect(parseDraft('string', ' a b ')).toBe(' a b ')
  })

  it('reads a finite number and refuses anything else', () => {
    expect(parseDraft('number', ' 14 ')).toBe(14)
    expect(parseDraft('number', '2.5')).toBe(2.5)
    expect(parseDraft('number', '')).toBeNull()
    expect(parseDraft('number', 'abc')).toBeNull()
    expect(parseDraft('number', 'Infinity')).toBeNull()
  })

  it('shows a value as text', () => {
    expect(draftOf(30)).toBe('30')
    expect(draftOf('x')).toBe('x')
  })
})

import { describe, expect, it } from 'vitest'

import { optionalText } from './optional-text'

describe('optionalText', () => {
  it('trims, and turns blank or missing text into null', () => {
    expect(optionalText('  hello ')).toBe('hello')
    expect(optionalText('   ')).toBeNull()
    expect(optionalText('')).toBeNull()
    expect(optionalText(null)).toBeNull()
    expect(optionalText(undefined)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'

import { isSameLanguage } from './language-code'

describe('isSameLanguage', () => {
  it('compares the part before the dash, ignoring case', () => {
    expect(isSameLanguage('en-US', 'EN')).toBe(true)
    expect(isSameLanguage('vi', 'vie')).toBe(false)
  })
})

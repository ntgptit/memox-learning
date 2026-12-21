import { describe, expect, it } from 'vitest'

import { initialLetter } from './initial-letter'

describe('initialLetter', () => {
  it('is the first letter, in upper case', () => {
    expect(initialLetter('từ vựng')).toBe('T')
    expect(initialLetter('Nature')).toBe('N')
  })

  it('skips the numbering in front of a name', () => {
    expect(initialLetter('01. Danh từ')).toBe('D')
    expect(initialLetter('03.1 Tính từ cơ bản')).toBe('T')
    expect(initialLetter('  (2) Du lịch')).toBe('D')
  })

  it('keeps a Korean syllable whole', () => {
    expect(initialLetter('한국어 단어')).toBe('한')
  })

  it('falls back to the first character, then to a question mark', () => {
    expect(initialLetter('2026')).toBe('2')
    expect(initialLetter('')).toBe('?')
    expect(initialLetter('   ')).toBe('?')
  })
})

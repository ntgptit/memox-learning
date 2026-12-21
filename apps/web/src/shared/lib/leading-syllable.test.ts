import { describe, expect, it } from 'vitest'

import { leadingSyllable } from './leading-syllable'

describe('leadingSyllable', () => {
  it('takes the first Hangul syllable of a Korean name', () => {
    expect(leadingSyllable('공항에서')).toBe('공')
  })

  it('takes the first Hangul syllable even when the name starts in another script', () => {
    expect(leadingSyllable('Chương 1: 봄이 오면')).toBe('봄')
  })

  it('falls back to the first letter, upper-cased, when the name has no Hangul', () => {
    expect(leadingSyllable('  món ăn')).toBe('M')
    expect(leadingSyllable('đi chợ')).toBe('Đ')
  })

  it('keeps a whole grapheme (a kanji, a letter with its combining mark)', () => {
    expect(leadingSyllable('挑戦する')).toBe('挑')
    expect(leadingSyllable('école')).toBe('É')
  })

  it('skips leading digits and punctuation for a letter, and returns empty for a name without one', () => {
    expect(leadingSyllable('(1) Gia đình')).toBe('G')
    expect(leadingSyllable('2024')).toBe('')
    expect(leadingSyllable('   ')).toBe('')
  })
})

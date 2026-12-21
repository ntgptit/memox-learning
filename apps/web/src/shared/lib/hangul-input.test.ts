import { describe, expect, it } from 'vitest'

import { eraseHangulAt, eraseHangulKey, HANGUL_NUMBER_ROW, HANGUL_ROWS, isKoreanLanguage, typeHangulAt, typeHangulKey, type CaretText } from './hangul-input'

const typeAll = (keys: string) => [...keys].reduce(typeHangulKey, '')

describe('typeHangulKey', () => {
  it('builds syllables from jamo', () => {
    expect(typeAll('ㅎㅏㄴㄱㅜㄱㅇㅓ')).toBe('한국어')
  })

  it('moves a final consonant to the next syllable when a vowel follows', () => {
    expect(typeAll('ㅇㅏㄴㅏ')).toBe('아나')
    expect(typeAll('ㄱㅏㅂㅅ')).toBe('값')
    expect(typeAll('ㄱㅏㅂㅅㅏ')).toBe('갑사')
  })

  it('combines two vowels into a compound vowel', () => {
    expect(typeAll('ㅇㅗㅏ')).toBe('와')
  })

  it('adds a space as it is and starts the next word fresh', () => {
    expect(typeAll('ㅇㅏㄴ ㅇㅏ')).toBe('안 아')
  })

  it('keeps what was already there, such as text typed on another keyboard', () => {
    expect(typeHangulKey('한국', 'ㅇ')).toBe('한국ㅇ')
    expect(typeHangulKey('abc', 'ㄱ')).toBe('abcㄱ')
  })
})

describe('eraseHangulKey', () => {
  it('takes away one jamo at a time', () => {
    expect(eraseHangulKey('값')).toBe('갑')
    expect(eraseHangulKey('갑')).toBe('가')
    expect(eraseHangulKey('가')).toBe('ㄱ')
    expect(eraseHangulKey('ㄱ')).toBe('')
  })

  it('takes a compound vowel back one step', () => {
    expect(eraseHangulKey('와')).toBe('오')
  })

  it('erases a letter that is not Hangul whole, and nothing from an empty text', () => {
    expect(eraseHangulKey('abc')).toBe('ab')
    expect(eraseHangulKey('')).toBe('')
  })
})

describe('HANGUL_ROWS', () => {
  it('has a number row of the ten digits', () => {
    expect(HANGUL_NUMBER_ROW.join('')).toBe('1234567890')
  })

  it('has three rows whose shifted rows are as long as the plain ones', () => {
    expect(HANGUL_ROWS.plain.map((row) => row.length)).toEqual([10, 9, 7])
    expect(HANGUL_ROWS.shifted.map((row) => row.length)).toEqual([10, 9, 7])
  })

  it('doubles only the five consonants and two vowels that have a doubled form', () => {
    const changed = HANGUL_ROWS.plain.flatMap((row, r) => row.filter((key, i) => HANGUL_ROWS.shifted[r]![i] !== key))
    expect(changed).toEqual(['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅐ', 'ㅔ'])
  })
})

describe('the keys are Hangul compatibility jamo, no look-alike', () => {
  it('uses only U+3131..U+3163 for every key, so ㅊ is Chieut (U+314A) and never a Han character such as 大 (U+5927)', () => {
    const keys = [...HANGUL_ROWS.plain, ...HANGUL_ROWS.shifted].flat()
    for (const key of keys) {
      expect(key).toHaveLength(1)
      const code = key.codePointAt(0)!
      expect(code).toBeGreaterThanOrEqual(0x3131)
      expect(code).toBeLessThanOrEqual(0x3163)
    }
    expect(HANGUL_ROWS.plain[2]).toContain('\u314A')
  })

  it('is Dubeolsik: consonants on the left, vowels on the right of each row', () => {
    expect(HANGUL_ROWS.plain.map((row) => row.join(''))).toEqual(['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'])
    expect(HANGUL_ROWS.shifted.map((row) => row.join(''))).toEqual(['ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'])
  })
})

describe('isKoreanLanguage', () => {
  it('reads the language part of a code', () => {
    expect(isKoreanLanguage('ko')).toBe(true)
    expect(isKoreanLanguage('KO-kr')).toBe(true)
    expect(isKoreanLanguage('vi')).toBe(false)
    expect(isKoreanLanguage('')).toBe(false)
  })
})

const caret = (value: string, position = value.length): CaretText => ({ value, selectionStart: position, selectionEnd: position })
const typeFrom = (field: CaretText, keys: string, joinFirst = true) => [...keys].reduce((current, key, i) => typeHangulAt(current, key, joinFirst || i > 0), field)

describe('typeHangulAt', () => {
  it('composes at the end with the caret after the text, as typeHangulKey does', () => {
    expect(typeFrom(caret(''), 'ㅎㅏㄴㄱㅜㄱㅇㅓ')).toEqual(caret('한국어'))
  })

  it('inserts in the middle, keeps the text after the caret and the caret after the new syllable', () => {
    expect(typeFrom(caret('한어', 1), 'ㄱㅜㄱ', false)).toEqual(caret('한국어', 2))
  })

  it('follows the text when composing makes it longer (안 + ㅏ → 아나)', () => {
    expect(typeHangulAt(caret('안다', 1), 'ㅏ', true)).toEqual(caret('아나다', 2))
  })

  it('starts a new letter after a tap in the text: the syllable before the caret is not touched', () => {
    expect(typeHangulAt(caret('한국', 1), 'ㅏ', false)).toEqual(caret('한ㅏ국', 2))
  })

  it('replaces a selection', () => {
    expect(typeHangulAt({ value: '한국어', selectionStart: 1, selectionEnd: 3 }, 'ㄱ', true)).toEqual(caret('한ㄱ', 2))
  })
})

describe('eraseHangulAt', () => {
  it('takes one jamo at a time while typing goes on (held Backspace: 한굯어사 → 하 in nine)', () => {
    let field = typeFrom(caret(''), 'ㅎㅏㄴㄱㅜㄱㅅㅇㅓㅅㅏ')
    for (let i = 0; i < 9; i += 1) field = eraseHangulAt(field, true)
    expect(field).toEqual(caret('하'))
  })

  it('takes one jamo before the caret and keeps the text after it', () => {
    expect(eraseHangulAt(caret('한국어', 2), true)).toEqual(caret('한구어', 2))
  })

  it('erases the whole letter before the caret after a tap in the text', () => {
    expect(eraseHangulAt(caret('한국어', 2), false)).toEqual(caret('한어', 1))
  })

  it('erases a selection, and nothing at the start', () => {
    expect(eraseHangulAt({ value: '한국어', selectionStart: 0, selectionEnd: 2 }, true)).toEqual(caret('어', 0))
    expect(eraseHangulAt(caret('한', 0), true)).toEqual(caret('한', 0))
  })
})

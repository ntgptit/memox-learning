import { describe, expect, it } from 'vitest'

import { classMark } from './class-mark'

describe('classMark', () => {
  it('keeps a short code with a digit from the name, as the class is called', () => {
    expect(classMark('Lớp Sơ cấp 2A')).toBe('2A')
    expect(classMark('Lớp Sơ cấp 1b')).toBe('1B')
    expect(classMark('JLPT N3 buổi tối')).toBe('N3')
  })

  it('takes the first letters of the first two words, skipping a leading "Lớp" and keeping Vietnamese marks', () => {
    expect(classMark('Lớp Ôn luyện')).toBe('ÔL')
    expect(classMark('Ứng dụng tiếng Hàn')).toBe('ỨD')
    expect(classMark('Luyện thi TOPIK II tối thứ Ba')).toBe('LT')
  })

  it('reads letters written with combining marks as one letter', () => {
    expect(classMark('Ôn luyẹn')).toBe('ÔL')
  })

  it('uses the first syllable of each word in Korean', () => {
    expect(classMark('한국어 회화')).toBe('한회')
    expect(classMark('초급 2반')).toBe('2반')
  })

  it('gives one letter for a one-word name', () => {
    expect(classMark('Business')).toBe('B')
    expect(classMark('회화')).toBe('회')
    expect(classMark('Lớp')).toBe('L')
  })

  it('is empty for an empty or blank name', () => {
    expect(classMark('')).toBe('')
    expect(classMark('   ')).toBe('')
  })

  it('ignores punctuation around words and never returns more than three characters', () => {
    expect(classMark('“Giao tiếp” – cơ bản')).toBe('GT')
    expect(classMark('Lớp 2024ABCD')).toBe('2')
    expect(classMark('Ngữ pháp trung cấp 12345')).toBe('NP')
  })
})

import { describe, expect, it } from 'vitest'

import { examCodeFrom } from './exam-code'

describe('examCodeFrom', () => {
  it('turns a Vietnamese title into a code without diacritics', () => {
    expect(examCodeFrom('Kiểm tra đọc tuần 7', new Set())).toBe('kiem-tra-doc-tuan-7')
    expect(examCodeFrom('  Đề thử — TOPIK I (số 3)!  ', new Set())).toBe('de-thu-topik-i-so-3')
  })

  it('falls back to "de" for a title with no Latin letter or digit', () => {
    expect(examCodeFrom('듣기 연습', new Set())).toBe('de')
  })

  it('adds a suffix when the teacher already has the code', () => {
    expect(examCodeFrom('Đề 1', new Set(['de-1']))).toBe('de-1-2')
    expect(examCodeFrom('Đề 1', new Set(['de-1', 'de-1-2']))).toBe('de-1-3')
  })

  it('keeps every code within 40 characters, the suffix included', () => {
    const long = 'Một tiêu đề rất dài cho một bài kiểm tra đọc hiểu nâng cao'
    const first = examCodeFrom(long, new Set())
    expect(first.length).toBeLessThanOrEqual(40)
    const second = examCodeFrom(long, new Set([first]))
    expect(second.length).toBeLessThanOrEqual(40)
    expect(second.endsWith('-2')).toBe(true)
    expect(second).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
})

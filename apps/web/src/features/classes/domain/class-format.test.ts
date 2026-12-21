import { describe, expect, it } from 'vitest'

import { groupJoinCode, initialsOf, normalizeJoinCode } from './class-format'

describe('groupJoinCode', () => {
  it('splits an 8-character code into two groups of four', () => {
    expect(groupJoinCode('K7MQ2XPA')).toBe('K7MQ 2XPA')
  })
  it('leaves any other length as it is', () => {
    expect(groupJoinCode('ABC')).toBe('ABC')
  })
})

describe('initialsOf', () => {
  it('takes the first letters of the first and last words', () => {
    expect(initialsOf('Trần Hoàng Phương Thảo')).toBe('TT')
    expect(initialsOf('nguyễn lan')).toBe('NL')
  })
  it('keeps one letter for a one-word or Hangul name', () => {
    expect(initialsOf('김민지')).toBe('김')
  })
  it('shows a question mark for a missing name', () => {
    expect(initialsOf(null)).toBe('?')
    expect(initialsOf('   ')).toBe('?')
  })
})

describe('normalizeJoinCode', () => {
  it('keeps letters and digits in upper case, as pasted with spaces or a dash', () => {
    expect(normalizeJoinCode('k7mq 2xpa')).toBe('K7MQ2XPA')
    expect(normalizeJoinCode(' K7MQ-2XPA ')).toBe('K7MQ2XPA')
  })
  it('stops at eight characters', () => {
    expect(normalizeJoinCode('K7MQ2XPA99')).toBe('K7MQ2XPA')
  })
})

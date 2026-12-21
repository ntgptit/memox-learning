import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { audioPositions, exactAudioPositions, jsonObjectOf, parseStoredJson } from './stored-json'

describe('parseStoredJson', () => {
  const shape = z.object({ code: z.string() })

  it('returns the parsed value when it has the expected shape', () => {
    expect(parseStoredJson(shape, '{"code":"T2"}', { code: '' })).toEqual({ code: 'T2' })
  })

  it('falls back on empty text, broken JSON and the wrong shape', () => {
    expect(parseStoredJson(shape, null, { code: '' })).toEqual({ code: '' })
    expect(parseStoredJson(shape, '', { code: '' })).toEqual({ code: '' })
    expect(parseStoredJson(shape, '{oops', { code: '' })).toEqual({ code: '' })
    expect(parseStoredJson(shape, '[1,2]', { code: '' })).toEqual({ code: '' })
    expect(parseStoredJson(z.array(z.number()), '{"a":1}', [])).toEqual([])
  })
})

describe('audioPositions', () => {
  it('keeps finite non-negative seconds and drops the rest', () => {
    expect(audioPositions.parse({ a: 12.5, b: -1, c: 'x', d: null, e: 0 })).toEqual({ a: 12.5, e: 0 })
  })

  it('reads anything that is not a plain object as no positions', () => {
    expect(audioPositions.parse(null)).toEqual({})
    expect(audioPositions.parse(undefined)).toEqual({})
    expect(audioPositions.parse([3, 4])).toEqual({})
    expect(audioPositions.parse('12')).toEqual({})
  })

  it('has an exact form that refuses a record with one bad entry', () => {
    expect(exactAudioPositions.safeParse({ a: 3 }).success).toBe(true)
    expect(exactAudioPositions.safeParse({ a: 3, b: -2 }).success).toBe(false)
    expect(exactAudioPositions.safeParse([3]).success).toBe(false)
  })
})

describe('jsonObjectOf', () => {
  it('reads an object given as a value or as JSON text', () => {
    expect(jsonObjectOf({ timed: true })).toEqual({ timed: true })
    expect(jsonObjectOf('{"timed":false}')).toEqual({ timed: false })
  })

  it('refuses arrays, primitives and broken text', () => {
    expect(jsonObjectOf([1])).toBeNull()
    expect(jsonObjectOf('[1]')).toBeNull()
    expect(jsonObjectOf(3)).toBeNull()
    expect(jsonObjectOf(null)).toBeNull()
    expect(jsonObjectOf('{oops')).toBeNull()
  })
})

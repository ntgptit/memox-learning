import { describe, expect, it } from 'vitest'

import { classifySessionChange, sameValue } from './session-origin'
import { createNewLearningState, type NewLearningState } from './session-state'

const DECK = '11111111-1111-4111-8111-111111111111'
const CARD_A = '33333333-3333-4333-8333-333333333331'
const CARD_B = '33333333-3333-4333-8333-333333333332'
const state = createNewLearningState(DECK, [CARD_A, CARD_B])
const own = { revision: 3, state }
const row = (revision: number, next: NewLearningState = state, status: 'active' | 'paused' | 'completed' = 'active') => ({ revision, status, state: next })

describe('classifySessionChange (AC-M9..M12)', () => {
  it('ignores the echo of its own save: same revision and snapshot, or an older revision', () => {
    expect(classifySessionChange(own, row(3))).toBe('own')
    expect(classifySessionChange(own, row(2, { ...state, position: 1 }))).toBe('own')
  })

  it('sees another device by a higher revision', () => {
    expect(classifySessionChange(own, row(4))).toBe('foreign')
    expect(classifySessionChange(own, row(9, { ...state, position: 1 }))).toBe('foreign')
  })

  it('sees another device at the same revision when the snapshot differs', () => {
    expect(classifySessionChange(own, row(3, { ...state, position: 1 }))).toBe('foreign')
    expect(classifySessionChange(own, row(3, { ...state, results: { review: { [CARD_A]: 'correct' } } }))).toBe('foreign')
  })

  it('compares snapshots by value, not by key order', () => {
    const reordered = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(state).reverse()))) as NewLearningState
    expect(Object.keys(reordered)[0]).not.toBe(Object.keys(state)[0])
    expect(classifySessionChange(own, row(3, reordered))).toBe('own')
  })

  it('reports a completed or missing row as finished elsewhere', () => {
    expect(classifySessionChange(own, row(4, state, 'completed'))).toBe('finished')
    expect(classifySessionChange(own, row(3, state, 'completed'))).toBe('finished')
    expect(classifySessionChange(own, null)).toBe('finished')
  })

  it('treats a paused row like an active one', () => {
    expect(classifySessionChange(own, row(3, state, 'paused'))).toBe('own')
  })
})

describe('sameValue', () => {
  it('compares nested values structurally', () => {
    expect(sameValue({ a: [1, { b: 2 }], c: null }, { c: null, a: [1, { b: 2 }] })).toBe(true)
    expect(sameValue({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false)
    expect(sameValue({ a: undefined }, { b: undefined })).toBe(false)
    expect(sameValue([], {})).toBe(false)
    expect(sameValue(null, {})).toBe(false)
  })
})

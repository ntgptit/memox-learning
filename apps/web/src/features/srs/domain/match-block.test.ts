import { describe, expect, it } from 'vitest'

import { EMPTY_MATCH_BLOCK, pairInBlock } from './match-block'

const BLOCK = ['a', 'b']

describe('pairInBlock', () => {
  it('remembers a card paired right at once and ends the block with its last card', () => {
    const first = pairInBlock(EMPTY_MATCH_BLOCK, BLOCK, 'a', true)
    expect(first).toMatchObject({ answer: { cardId: 'a', outcome: 'correct' }, blockDone: false })
    const last = pairInBlock(first.state, BLOCK, 'b', true)
    expect(last).toMatchObject({ answer: { cardId: 'b', outcome: 'correct' }, blockDone: true })
  })

  it('forgets a card missed first, but only answers it once it is paired right', () => {
    const missed = pairInBlock(EMPTY_MATCH_BLOCK, BLOCK, 'a', false)
    expect(missed.answer).toBeNull()
    expect(missed.blockDone).toBe(false)
    expect(pairInBlock(missed.state, BLOCK, 'a', true).answer).toEqual({ cardId: 'a', outcome: 'wrong' })
  })

  it('every pairing is an attempt: wrong, wrong, right on one card gives three attempts and one scored `wrong` (Q-CL1)', () => {
    const one = pairInBlock(EMPTY_MATCH_BLOCK, BLOCK, 'a', false)
    const two = pairInBlock(one.state, BLOCK, 'a', false)
    const three = pairInBlock(two.state, BLOCK, 'a', true)
    expect([one.attempt, two.attempt, three.attempt]).toEqual([
      { cardId: 'a', outcome: 'wrong' },
      { cardId: 'a', outcome: 'wrong' },
      { cardId: 'a', outcome: 'correct' },
    ])
    expect([one.scored, two.scored, three.scored]).toEqual([null, null, { cardId: 'a', outcome: 'wrong' }])
  })

  it('a right pairing at once is one attempt (right) and one scored `correct`', () => {
    const step = pairInBlock(EMPTY_MATCH_BLOCK, BLOCK, 'a', true)
    expect(step.attempt).toEqual({ cardId: 'a', outcome: 'correct' })
    expect(step.scored).toEqual({ cardId: 'a', outcome: 'correct' })
    expect(step.answer).toEqual(step.scored)
  })

  it('does not change the state it was given', () => {
    const before = pairInBlock(EMPTY_MATCH_BLOCK, BLOCK, 'a', false).state
    pairInBlock(before, BLOCK, 'a', true)
    expect([...before.matched]).toEqual([])
    expect([...before.missed]).toEqual(['a'])
    expect(EMPTY_MATCH_BLOCK.missed.size).toBe(0)
  })

  it('ends a block of one card at its first right pair', () => {
    expect(pairInBlock(EMPTY_MATCH_BLOCK, ['a'], 'a', true).blockDone).toBe(true)
  })
})

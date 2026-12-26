import { describe, expect, it } from 'vitest'

import type { NewLearningStep } from './new-learning-flow'
import { answerGuess, answerMatch, answerQuestion, forgetFill, retryFill } from './new-learning-session'
import { isSlip } from './session-slip'
import { createNewLearningState } from './session-state'

const DECK = '11111111-1111-4111-8111-111111111111'
const CARDS = ['33333333-3333-4333-8333-000000000001', '33333333-3333-4333-8333-000000000002']
const at = (step: NewLearningStep) => createNewLearningState(DECK, CARDS, [step])

describe('isSlip', () => {
  it('a right answer is none', () => {
    expect(isSlip(at('match'), answerMatch(at('match'), CARDS[0]!, true))).toBe(false)
    expect(isSlip(at('guess'), answerGuess(at('guess'), 'correct', false))).toBe(false)
    expect(isSlip(at('fill'), answerQuestion(at('fill'), 'correct', true))).toBe(false)
  })

  it('a wrong pair is one, although the snapshot keeps no result for it', () => {
    const wrong = answerMatch(at('match'), CARDS[0]!, false)
    expect(wrong.state.results).toEqual({})
    expect(isSlip(at('match'), wrong)).toBe(true)
  })

  it('a wrong pick and a forgotten card are', () => {
    expect(isSlip(at('guess'), answerGuess(at('guess'), 'wrong', false))).toBe(true)
    expect(isSlip(at('recall'), answerQuestion(at('recall'), 'wrong'))).toBe(true)
    expect(isSlip(at('fill'), forgetFill(at('fill')))).toBe(true)
  })

  it('a Fill typed wrong and tried again is, recorded or not', () => {
    expect(isSlip(at('fill'), retryFill(at('fill'), { recorded: false }))).toBe(true)
    expect(isSlip(at('fill'), retryFill(at('fill'), { recorded: true }))).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'

import {
  CardNotInBlockError,
  SessionStepMismatchError,
  answerMatch,
  answerQuestion,
  answerGuess,
  answerReview,
  countReviewPage,
  forgetFill,
  matchBlock,
  moveReview,
  retryFill,
  reviewPages,
  skipFinishedReview,
  type GuessOutcome,
  type QuestionOutcome,
  type SessionTransition,
} from './new-learning-session'
import type { NewLearningStep } from './new-learning-flow'
import { createNewLearningState, currentCardOf, newLearningStateV3Schema, type NewLearningState } from './session-state'
import { CONFIG, answerRight, cardId as progressCardId, forget, learnedOf, playUntilLastStep, freshSession, retryUnrecorded, wrongAnswer } from '../../../../tests/study-progress'

const DECK = '11111111-1111-4111-8111-111111111111'
const cardId = (index: number) => `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`
const cards = (count: number) => Array.from({ length: count }, (_, index) => cardId(index + 1))

function valid(transition: SessionTransition): SessionTransition {
  newLearningStateV3Schema.parse(transition.state)
  return transition
}

function at(step: NewLearningStep, queue: string[], steps?: NewLearningStep[]): NewLearningState {
  const state = createNewLearningState(DECK, queue, steps)
  return { ...state, currentStep: step, steps: steps ?? state.steps }
}

describe('Review', () => {
  it('passes each card once and moves to the next game after the last one', () => {
    let state = at('review', cards(2))
    const first = valid(answerReview(state))
    expect(first).toMatchObject({ passedCardId: cardId(1), finished: false, state: { currentStep: 'review', position: 1 } })
    state = first.state
    const second = valid(answerReview(state))
    expect(second).toMatchObject({ passedCardId: cardId(2), finished: false, state: { currentStep: 'match', position: 0 } })
  })
})

function reviewing(queue: string[], counted: string[] = [], steps?: NewLearningStep[]): NewLearningState {
  const state = at('review', queue, steps)
  return { ...state, results: counted.length === 0 ? {} : { review: Object.fromEntries(counted.map((id) => [id, 'correct' as const])) } }
}

describe('reviewPages (AC-R1..R4)', () => {
  it('is the whole queue for a new Review game', () => {
    expect(reviewPages(reviewing(cards(7)))).toEqual(cards(7))
  })

  it('drops cards already counted, keeping queue order', () => {
    const state = reviewing(cards(8), [cardId(1), cardId(2), cardId(5)])
    expect(reviewPages(state)).toEqual([cardId(3), cardId(4), cardId(6), cardId(7), cardId(8)])
  })

  it('tops a short remainder up to 5 pages with counted cards in queue order', () => {
    const state = reviewing(cards(8), [cardId(1), cardId(2), cardId(3), cardId(5), cardId(6), cardId(8)])
    expect(reviewPages(state)).toEqual([cardId(4), cardId(7), cardId(1), cardId(2), cardId(3)])
  })

  it('does not top up when the queue itself has fewer than 5 cards', () => {
    expect(reviewPages(reviewing(cards(3), [cardId(1)]))).toEqual([cardId(2), cardId(3)])
  })

  it('is empty once every card is counted, and gives the same pages for the same snapshot', () => {
    expect(reviewPages(reviewing(cards(6), cards(6)))).toEqual([])
    const state = reviewing(cards(9), cards(9).slice(0, 7))
    expect(reviewPages(state)).toEqual(reviewPages(structuredClone(state)))
  })
})

describe('moveReview (AC-R5..R8)', () => {
  const pages = cards(3)

  it('counts the card left behind, going forward or back, and sets the position of the page shown', () => {
    const state = reviewing(cards(3))
    const forward = valid(moveReview(state, pages, 0, 1))
    expect(forward).toMatchObject({ passedCardId: cardId(1), finished: false, answer: null, state: { currentStep: 'review', position: 1 } })
    expect(forward.state.results.review).toEqual({ [cardId(1)]: 'correct' })
    const back = valid(moveReview(forward.state, pages, 1, 0))
    expect(back).toMatchObject({ passedCardId: cardId(2), state: { position: 0 } })
    expect(back.state.results.review).toEqual({ [cardId(1)]: 'correct', [cardId(2)]: 'correct' })
  })

  it('counts a card once per round: leaving a counted card again passes nothing', () => {
    const first = valid(moveReview(reviewing(cards(3)), pages, 0, 1))
    const again = valid(moveReview(first.state, pages, 1, 0))
    const third = valid(moveReview(again.state, pages, 0, 1))
    expect(third.passedCardId).toBeNull()
    expect(third.state.results.review).toEqual(again.state.results.review)
  })

  it('moving onto the end page counts the last card and completes the step at once', () => {
    const state = { ...reviewing(cards(3)), position: 2 }
    const end = valid(moveReview(state, pages, 2, 3))
    expect(end).toMatchObject({ passedCardId: cardId(3), finished: false, answer: null, state: { currentStep: 'match', position: 0 } })
  })

  it('the end of Review finishes the session when it is the only game', () => {
    const state = { ...reviewing(cards(2), [], ['review']), position: 1 }
    expect(valid(moveReview(state, cards(2), 1, 2))).toMatchObject({ passedCardId: cardId(2), finished: true })
  })

  it('moving by pages of a reopened, topped-up list works from the queue positions', () => {
    const queue = cards(6)
    const state = reviewing(queue, [cardId(1), cardId(2), cardId(3), cardId(4), cardId(5)])
    const topped = reviewPages(state)
    expect(topped).toEqual([cardId(6), cardId(1), cardId(2), cardId(3), cardId(4)])
    const forward = valid(moveReview(state, topped, 0, 1))
    expect(forward).toMatchObject({ passedCardId: cardId(6), state: { position: 0 } })
    expect(valid(moveReview(forward.state, topped, 4, 5))).toMatchObject({ passedCardId: null, state: { currentStep: 'match' } })
  })

  it('rejects jumps, pages outside the list, and other games', () => {
    const state = reviewing(cards(3))
    expect(() => moveReview(state, pages, 0, 2)).toThrow(RangeError)
    expect(() => moveReview(state, pages, 0, 0)).toThrow(RangeError)
    expect(() => moveReview(state, pages, 0, -1)).toThrow(RangeError)
    expect(() => moveReview(state, pages, 3, 2)).toThrow(RangeError)
    expect(() => moveReview({ ...state, currentStep: 'match' }, pages, 0, 1)).toThrow(SessionStepMismatchError)
  })
})

describe('countReviewPage (AC-R14)', () => {
  const pages = cards(3)

  it('counts the card on show once, without changing the page or the step', () => {
    const state = { ...reviewing(cards(3)), position: 1 }
    const counted = valid(countReviewPage(state, pages, 1))
    expect(counted).toMatchObject({ passedCardId: cardId(2), finished: false, answer: null, state: { currentStep: 'review', position: 1 } })
    expect(counted.state.results.review).toEqual({ [cardId(2)]: 'correct' })
    const again = valid(countReviewPage(counted.state, pages, 1))
    expect(again).toMatchObject({ passedCardId: null, state: counted.state })
  })

  it('does nothing for a card already counted, the end page, or a page outside the list', () => {
    const state = reviewing(cards(3), [cardId(1)])
    expect(countReviewPage(state, pages, 0)).toMatchObject({ passedCardId: null, state })
    expect(countReviewPage(state, pages, 3)).toMatchObject({ passedCardId: null, state })
    expect(countReviewPage(state, pages, -1)).toMatchObject({ passedCardId: null, state })
  })

  it('then leaving the page does not count it a second time', () => {
    const counted = countReviewPage(reviewing(cards(3)), pages, 0)
    expect(valid(moveReview(counted.state, pages, 0, 1)).passedCardId).toBeNull()
  })

  it('refuses another game', () => {
    expect(() => countReviewPage(at('match', cards(3)), pages, 0)).toThrow(SessionStepMismatchError)
  })
})

describe('skipFinishedReview (AC-R3)', () => {
  it('skips Review when every card is counted, and leaves it alone otherwise', () => {
    expect(skipFinishedReview(reviewing(cards(3), [cardId(1)]))).toBeNull()
    const skipped = skipFinishedReview(reviewing(cards(3), cards(3)))
    expect(skipped).toMatchObject({ passedCardId: null, finished: false, answer: null, state: { currentStep: 'match', position: 0 } })
    expect(skipFinishedReview(reviewing(cards(3), cards(3), ['review']))).toMatchObject({ finished: true })
    expect(skipFinishedReview(at('match', cards(3)))).toBeNull()
  })
})

describe('Match', () => {
  it('splits the window into blocks of 5', () => {
    const state = at('match', cards(7))
    expect(matchBlock(state)).toEqual(cards(5))
    expect(matchBlock({ ...state, position: 5 })).toEqual(cards(7).slice(5))
  })

  it('passes a card on a correct pair, ignores wrong pairs, then moves to the next block', () => {
    let state = at('match', cards(6))
    const wrong = valid(answerMatch(state, cardId(2), false))
    expect(wrong).toMatchObject({ passedCardId: null, state: { position: 0 } })
    expect(wrong.state.results.match).toBeUndefined()

    for (const id of cards(5)) {
      const transition = valid(answerMatch(state, id, true))
      expect(transition.passedCardId).toBe(id)
      state = transition.state
    }
    expect(state).toMatchObject({ currentStep: 'match', position: 5 })
    expect(matchBlock(state)).toEqual([cardId(6)])

    const last = valid(answerMatch(state, cardId(6), true))
    expect(last.state).toMatchObject({ currentStep: 'guess', position: 0 })
  })

  it('rejects a card outside the block or already matched', () => {
    let state = at('match', cards(6))
    expect(() => answerMatch(state, cardId(6), true)).toThrow(CardNotInBlockError)
    state = answerMatch(state, cardId(1), true).state
    expect(() => answerMatch(state, cardId(1), true)).toThrow(CardNotInBlockError)
  })
})

describe('Recall / Fill', () => {
  it('replays wrong cards FIFO after the first pass, wrong replays go to the back', () => {
    let state = at('recall', cards(3))
    const answers: [QuestionOutcome, string | null][] = [
      ['wrong', null],
      ['correct', cardId(2)],
      ['wrong', null],
    ]
    for (const [outcome, passed] of answers) {
      const transition = valid(answerQuestion(state, outcome))
      expect(transition.passedCardId).toBe(passed)
      state = transition.state
    }
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1), cardId(3)] })
    expect(currentCardOf(state)).toBe(cardId(1))

    state = valid(answerQuestion(state, 'wrong')).state
    expect(state.replayQueue).toEqual([cardId(3), cardId(1)])
    state = valid(answerQuestion(state, 'correct')).state
    expect(state.replayQueue).toEqual([cardId(1)])
    const end = valid(answerQuestion(state, 'correct'))
    expect(end).toMatchObject({ passedCardId: cardId(1), finished: false, state: { currentStep: 'fill', position: 0, replayQueue: [], replaying: false } })
    expect(end.state.results.recall).toEqual({ [cardId(1)]: 'wrong', [cardId(2)]: 'correct', [cardId(3)]: 'wrong' })
  })

  it('treats a Fill "try again" like a wrong answer for the queue but records no result', () => {
    let state = at('fill', cards(2))
    state = valid(answerQuestion(state, 'replay_unrecorded')).state
    expect(state.replayQueue).toEqual([cardId(1)])
    expect(state.results.fill).toBeUndefined()
  })

  it('finishes the session after the last enabled game', () => {
    let state = at('fill', cards(1))
    const end = valid(answerQuestion(state, 'correct'))
    expect(end).toMatchObject({ finished: true, passedCardId: cardId(1) })
    state = end.state
    expect(state.pending).toBeNull()
  })

  it('skips disabled games', () => {
    const state = at('review', cards(1), ['review', 'fill'])
    expect(valid(answerReview(state)).state.currentStep).toBe('fill')
  })

  it('clears the pending answer on every transition', () => {
    const state = { ...at('recall', cards(2)), pending: { cardId: cardId(1), revealed: true, answer: 'x' } }
    expect(answerQuestion(state, 'correct').state.pending).toBeNull()
  })
})

describe('answerGuess (Q-F1, AC-G11, AC-G12)', () => {
  const tap = (correct: boolean, hadWrong = false): [GuessOutcome, boolean] => [correct ? 'correct' : 'wrong', hadWrong]

  it('a right tap first time passes the card and moves on, like any right answer', () => {
    const right = valid(answerGuess(at('guess', cards(3)), ...tap(true)))
    expect(right).toMatchObject({ passedCardId: cardId(1), finished: false, answer: { cardId: cardId(1), correct: true }, state: { position: 1, replayQueue: [] } })
    expect(right.state.results.guess).toEqual({ [cardId(1)]: 'correct' })
  })

  it('a wrong tap stays on the question, counts a wrong answer each time, queues the card once, keeps the first result', () => {
    const first = valid(answerGuess(at('guess', cards(3)), ...tap(false)))
    expect(first).toMatchObject({ passedCardId: null, finished: false, answer: { cardId: cardId(1), correct: false }, state: { position: 0, replaying: false, replayQueue: [cardId(1)] } })
    const second = valid(answerGuess(first.state, ...tap(false, true)))
    expect(second).toMatchObject({ passedCardId: null, answer: { cardId: cardId(1), correct: false }, state: { position: 0, replayQueue: [cardId(1)] } })
    expect(second.state.results.guess).toEqual({ [cardId(1)]: 'wrong' })
  })

  it('a right tap after wrong ones passes the game, counts one right answer, leaves the card in the replay queue, result stays wrong', () => {
    const wrong = valid(answerGuess(at('guess', cards(3)), ...tap(false)))
    const right = valid(answerGuess(wrong.state, ...tap(true, true)))
    expect(right).toMatchObject({ passedCardId: cardId(1), answer: { cardId: cardId(1), correct: true }, state: { position: 1, replayQueue: [cardId(1)] } })
    expect(right.state.results.guess?.[cardId(1)]).toBe('wrong')
  })

  it('asks the queued cards again after the first pass; right at once leaves the queue, the game ends when it is empty', () => {
    let state = valid(answerGuess(at('guess', cards(2)), ...tap(false))).state
    state = valid(answerGuess(state, ...tap(true, true))).state
    const lastPass = valid(answerGuess(state, ...tap(true)))
    expect(lastPass.state).toMatchObject({ replaying: true, replayQueue: [cardId(1)], position: 1 })
    expect(currentCardOf(lastPass.state)).toBe(cardId(1))
    const replayed = valid(answerGuess(lastPass.state, ...tap(true)))
    expect(replayed).toMatchObject({ passedCardId: cardId(1), finished: false, state: { currentStep: 'recall', position: 0, replayQueue: [], replaying: false } })
  })

  it('in the replay a wrong tap stays (queue unchanged), then right goes to the back of the queue', () => {
    let state = valid(answerGuess(at('guess', cards(3)), ...tap(false))).state
    state = valid(answerGuess(state, ...tap(true, true))).state
    state = valid(answerGuess(valid(answerGuess(state, ...tap(false))).state, ...tap(true, true))).state
    state = valid(answerGuess(state, ...tap(true))).state
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1), cardId(2)] })

    const wrong = valid(answerGuess(state, ...tap(false)))
    expect(wrong).toMatchObject({ passedCardId: null, answer: { cardId: cardId(1), correct: false }, state: { replayQueue: [cardId(1), cardId(2)], replaying: true } })
    const rightAfterWrong = valid(answerGuess(wrong.state, ...tap(true, true)))
    expect(rightAfterWrong).toMatchObject({ passedCardId: cardId(1), finished: false, state: { replayQueue: [cardId(2), cardId(1)] } })
    const rightAtOnce = valid(answerGuess(rightAfterWrong.state, ...tap(true)))
    expect(rightAtOnce.state.replayQueue).toEqual([cardId(1)])
  })

  it('the only card in the replay that was wrong on this screen is asked again instead of ending the game', () => {
    let state = valid(answerGuess(at('guess', cards(1)), ...tap(false))).state
    state = valid(answerGuess(state, ...tap(true, true))).state
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1)] })
    const again = valid(answerGuess(state, ...tap(true, true)))
    expect(again.state).toMatchObject({ currentStep: 'guess', replayQueue: [cardId(1)], replaying: true })
    const done = valid(answerGuess(again.state, ...tap(true)))
    expect(done.state.currentStep).toBe('recall')
  })

  it('the last enabled game finishes the session; the snapshot stays valid and pending is cleared', () => {
    const only = at('guess', cards(1), ['guess'])
    expect(valid(answerGuess(only, ...tap(true)))).toMatchObject({ finished: true, passedCardId: cardId(1) })
    const pending = { ...at('guess', cards(2)), pending: { cardId: cardId(1), revealed: true, answer: 'x' } }
    expect(answerGuess(pending, ...tap(false)).state.pending).toBeNull()
  })
})

describe('retryFill and hadWrong (Fill, W-8)', () => {
  it('"Try again" after a wrong typing keeps the card on screen, queues it once, records nothing', () => {
    const state = at('fill', cards(3))
    const retry = valid(retryFill(state, { recorded: false }))
    expect(retry).toMatchObject({ passedCardId: null, finished: false, answer: null, state: { position: 0, replayQueue: [cardId(1)], replaying: false } })
    expect(retry.state.results.fill).toBeUndefined()
    const again = valid(retryFill(retry.state, { recorded: false }))
    expect(again.state.replayQueue).toEqual([cardId(1)])
  })

  it('"Show answer" then "Try again" keeps the card, records one wrong answer, first result wrong', () => {
    const retry = valid(retryFill(at('fill', cards(2)), { recorded: true }))
    expect(retry).toMatchObject({ passedCardId: null, answer: { cardId: cardId(1), correct: false }, state: { position: 0, replayQueue: [cardId(1)] } })
    expect(retry.state.results.fill).toEqual({ [cardId(1)]: 'wrong' })
  })

  it('a right typing after the retry passes the card and moves on; the card is asked again in the replay', () => {
    const retry = valid(retryFill(at('fill', cards(2)), { recorded: false }))
    const right = valid(answerQuestion(retry.state, 'correct'))
    expect(right).toMatchObject({ passedCardId: cardId(1), answer: { cardId: cardId(1), correct: true }, state: { position: 1, replayQueue: [cardId(1)] } })
  })

  it('in the replay the card is already the head of the queue: retry changes nothing but the pending answer', () => {
    let state = valid(retryFill(at('fill', cards(1)), { recorded: false })).state
    state = valid(answerQuestion(state, 'correct')).state
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1)] })
    const retry = valid(retryFill({ ...state, pending: { cardId: cardId(1), revealed: true, answer: 'x' } }, { recorded: false }))
    expect(retry.state).toMatchObject({ replayQueue: [cardId(1)], pending: null })
  })

  it('a right answer in the replay goes to the back when the card was wrong on this screen, off the queue otherwise', () => {
    let state = valid(retryFill(at('fill', cards(2)), { recorded: false })).state
    state = valid(answerQuestion(state, 'correct')).state
    state = valid(answerQuestion(state, 'correct')).state
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1)] })
    const back = valid(answerQuestion(state, 'correct', true))
    expect(back.state).toMatchObject({ currentStep: 'fill', replayQueue: [cardId(1)], replaying: true })
    const off = valid(answerQuestion(state, 'correct'))
    expect(off.state.replayQueue).toEqual([])
  })

  it('refuses another game', () => {
    expect(() => retryFill(at('recall', cards(1)), { recorded: false })).toThrow(SessionStepMismatchError)
  })
})

describe('forgetFill ("I forgot this word", Fill, AC-AU3g)', () => {
  it('moves on without a result, a counted answer or a pass; the card is not queued', () => {
    const forgot = valid(forgetFill(at('fill', cards(3))))
    expect(forgot).toMatchObject({ passedCardId: null, finished: false, answer: null, forgotCardId: cardId(1), state: { position: 1, replayQueue: [] } })
    expect(forgot.state.results.fill).toBeUndefined()
  })

  it('takes a card already in the replay queue out of it (first pass)', () => {
    const retry = valid(retryFill(at('fill', cards(2)), { recorded: false }))
    expect(retry.state.replayQueue).toEqual([cardId(1)])
    const forgot = valid(forgetFill(retry.state))
    expect(forgot.state).toMatchObject({ position: 1, replayQueue: [], pending: null })
  })

  it('in the replay: the next head is asked, or the game ends when the queue is empty', () => {
    let state = valid(retryFill(at('fill', cards(2)), { recorded: false })).state
    state = valid(answerQuestion(state, 'wrong')).state
    state = valid(answerQuestion(state, 'wrong')).state
    expect(state).toMatchObject({ replaying: true, replayQueue: [cardId(1), cardId(2)] })
    const first = valid(forgetFill(state))
    expect(first).toMatchObject({ forgotCardId: cardId(1), finished: false, state: { replayQueue: [cardId(2)], replaying: true } })
    const last = valid(forgetFill(first.state))
    expect(last).toMatchObject({ forgotCardId: cardId(2), finished: true, state: { replayQueue: [] } })
  })

  it('the last card of the last game finishes the session; the last card of the first pass ends the first pass', () => {
    expect(valid(forgetFill(at('fill', cards(1)))).finished).toBe(true)
    const withQueue = valid(retryFill(at('fill', cards(2)), { recorded: false })).state
    const second = { ...withQueue, position: 1, replayQueue: [cardId(1)] }
    expect(valid(forgetFill(second)).state).toMatchObject({ replaying: true, replayQueue: [cardId(1)] })
  })

  it('refuses another game', () => {
    expect(() => forgetFill(at('recall', cards(1)))).toThrow(SessionStepMismatchError)
    expect(() => forgetFill(at('guess', cards(1)))).toThrow(SessionStepMismatchError)
  })
})

describe('step guard', () => {
  it('refuses an answer meant for another game', () => {
    expect(() => answerReview(at('guess', cards(1)))).toThrow(SessionStepMismatchError)
    expect(() => answerQuestion(at('match', cards(1)), 'correct')).toThrow(SessionStepMismatchError)
    expect(() => answerQuestion(at('guess', cards(1)), 'correct')).toThrow(SessionStepMismatchError)
    expect(() => answerGuess(at('recall', cards(1)), 'correct', false)).toThrow(SessionStepMismatchError)
    expect(() => answerMatch(at('review', cards(1)), cardId(1), true)).toThrow(SessionStepMismatchError)
  })
})

describe('whole session', () => {
  it('reaches the end with every card passing every game, through valid snapshots only', () => {
    const queue = cards(7)
    let state = createNewLearningState(DECK, queue)
    const passed = new Map<NewLearningStep, Set<string>>()
    let finished = false
    let turns = 0
    while (!finished) {
      turns += 1
      expect(turns).toBeLessThan(200)
      const step = state.currentStep
      let transition: SessionTransition
      if (step === 'review') transition = answerReview(state)
      else if (step === 'match') {
        const next = matchBlock(state).find((id) => state.results.match?.[id] !== 'correct')!
        transition = answerMatch(state, next, true)
      } else {
        const current = currentCardOf(state)!
        const wrongBefore = state.results[step]?.[current] !== undefined
        transition = step === 'guess' ? answerGuess(state, wrongBefore ? 'correct' : 'wrong', wrongBefore && !state.replaying) : answerQuestion(state, wrongBefore ? 'correct' : 'wrong')
      }
      valid(transition)
      if (transition.passedCardId !== null) {
        const set = passed.get(step) ?? new Set()
        if (step !== 'guess') expect(set.has(transition.passedCardId)).toBe(false)
        set.add(transition.passedCardId)
        passed.set(step, set)
      }
      state = transition.state
      finished = transition.finished
    }
    for (const step of ['review', 'match', 'guess', 'recall', 'fill'] as const) {
      expect(passed.get(step)?.size).toBe(queue.length)
    }
  })
})

describe('counted answers (day statistics)', () => {
  it('counts every Match and question attempt, replays included, but not Review or a Fill "try again"', () => {
    expect(answerReview(at('review', cards(2))).answer).toBeNull()

    const match = at('match', cards(2))
    expect(answerMatch(match, cardId(2), false).answer).toEqual({ cardId: cardId(2), correct: false })
    expect(answerMatch(match, cardId(1), true).answer).toEqual({ cardId: cardId(1), correct: true })

    const wrong = answerQuestion(at('recall', cards(1)), 'wrong')
    expect(wrong.answer).toEqual({ cardId: cardId(1), correct: false })
    expect(wrong.state.replaying).toBe(true)
    expect(answerQuestion(wrong.state, 'correct').answer).toEqual({ cardId: cardId(1), correct: true })

    expect(answerQuestion(at('fill', cards(1)), 'replay_unrecorded').answer).toBeNull()
  })
})

describe('learned (snapshot v4) per transition', () => {
  const lastGameOf = (config: readonly NewLearningStep[]) => playUntilLastStep(freshSession(5, config)).state

  const lastGames = [
    ['Fill (A)', CONFIG.A],
    ['Recall (R)', CONFIG.R],
    ['Guess (G)', CONFIG.G],
    ['Match (C)', CONFIG.C],
  ] as const
  for (const [name, config] of lastGames) {
    it(`P-S06..S09: a right answer in the last game, ${name}, passes the card (passedCardId)`, () => {
      expect(answerRight(lastGameOf(config)).passedCardId).toBe(progressCardId(1))
    })
    it(`P-S06..S09: ...and puts it in learned, ${name}`, () => {
      expect(learnedOf(answerRight(lastGameOf(config)).state)).toEqual([progressCardId(1)])
    })
  }

  it('P-S05/P-X01: answers in games before the last never put a card in learned', () => {
    let state = freshSession(5)
    while (state.currentStep !== 'fill') {
      state = answerRight(state).state
      expect(learnedOf(state)).toEqual([])
    }
  })

  it('P-F02/P-G01: a card that was wrong first then right passes at the right answer, once, and stays queued for the replay', () => {
    const before = lastGameOf(CONFIG.A)
    const retried = retryUnrecorded(before)
    expect(retried.passedCardId).toBeNull()
    expect(retried.state.replayQueue).toEqual([progressCardId(1)])
    const passed = answerRight(retried.state)
    expect(passed.passedCardId).toBe(progressCardId(1))
    expect(passed.state.replayQueue).toEqual([progressCardId(1)])
  })

  it('P-L03: a wrong Recall answer does not pass the card (no learned until a right answer in the replay)', () => {
    const before = lastGameOf(CONFIG.R)
    const wrong = wrongAnswer(before)
    expect(wrong.passedCardId).toBeNull()
    expect(learnedOf(wrong.state)).toEqual([])
  })

  it('P-F05/P-F09: "I forgot" on a card that is not learned keeps learned as it was and passes nothing', () => {
    const before = lastGameOf(CONFIG.A)
    const result = forget(before)
    expect(result.passedCardId).toBeNull()
    expect(result.forgotCardId).toBe(progressCardId(1))
    expect(learnedOf(result.state)).toEqual(learnedOf(before))
  })

  it('P-F06: "I forgot" in the replay takes a learned card out of learned', () => {
    let state = lastGameOf(CONFIG.A)
    state = retryUnrecorded(state).state
    state = answerRight(state).state
    for (let index = 0; index < 4; index += 1) state = answerRight(state).state
    expect(learnedOf(state)).toHaveLength(5)
    expect(state.replaying).toBe(true)
    const result = forget(state)
    expect(result.finished).toBe(true)
    expect(learnedOf(result.state)).toHaveLength(4)
    expect(learnedOf(result.state)).not.toContain(progressCardId(1))
  })

  it('P-G03: passing the same card again in the replay does not duplicate it in learned', () => {
    let state = lastGameOf(CONFIG.G)
    state = answerGuess(state, 'wrong', false).state
    state = answerGuess(state, 'correct', true).state
    for (let index = 0; index < 4; index += 1) state = answerRight(state).state
    state = answerGuess(state, 'correct', false).state
    expect(new Set(learnedOf(state)).size).toBe(learnedOf(state).length)
    expect(learnedOf(state)).toHaveLength(5)
  })
})

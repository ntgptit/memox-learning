import { describe, expect, it } from 'vitest'

import {
  CONFIG,
  answerRight,
  cardId,
  cards,
  forget,
  freshSession,
  hasSessionLearningPercent,
  learnedOf,
  percentOf,
  playUntilLastStep,
  reopened,
  retryRecorded,
  retryUnrecorded,
  rightMoves,
  trace,
  wrongAnswer,
} from '../../../../tests/study-progress'
import type { NewLearningStep } from './new-learning-flow'
import { answerGuess, answerMatch, answerQuestion, countReviewPage, moveReview, reviewPages, type SessionTransition } from './new-learning-session'
import { createNewLearningState, type NewLearningState } from './session-state'


type Move = (state: NewLearningState) => SessionTransition
const right: Move = (state) => answerRight(state)
const lastGame = (config: readonly NewLearningStep[], count = 5) => playUntilLastStep(freshSession(count, config)).state

describe('sessionLearningPercent: every game moves the bar (§4.1)', () => {
  it('P-S01: a fresh session of configuration A is at 0', () => {
    expect(percentOf(freshSession(5))).toBe(0)
  })

  it('P-S02/S03/S04 (domain half): the percentage is a pure function of the snapshot; a fresh session is 0 whatever the cards did before', () => {
    expect(hasSessionLearningPercent()).toBe(true)
    expect(percentOf(freshSession(5))).toBe(0)
    expect(percentOf(reopened(freshSession(5)))).toBe(0)
  })

  it('P-S05: Review, Match, Guess and Recall right on five cards: each card moves the bar 4 points, 4 … 80, never backwards', () => {
    const { percents } = playUntilLastStep(freshSession(5))
    expect(percents).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80])
  })

  it('P-S06: then Fill right on cards 1..5 → 84, 88, 92, 96, 100 and the session finishes', () => {
    const { percents, last } = trace(lastGame(CONFIG.A), rightMoves(5))
    expect(percents).toEqual([84, 88, 92, 96, 100])
    expect(last?.finished).toBe(true)
  })

  it('P-S07: Fill off (R): Recall is the last game; it opens at 75 and "Nhớ" 1..5 → 80 … 100', () => {
    const start = lastGame(CONFIG.R)
    expect(percentOf(start)).toBe(75)
    const { percents, last } = trace(start, rightMoves(5))
    expect(percents).toEqual([80, 85, 90, 95, 100])
    expect(last?.finished).toBe(true)
  })

  it('P-S08: up to Guess (G): Guess opens at 66 and right on 5 cards → 73, 80, 86, 93, 100', () => {
    expect(trace(lastGame(CONFIG.G), rightMoves(5)).percents).toEqual([73, 80, 86, 93, 100])
  })

  it('P-S09: Match after Review (C): Match opens at 50 and five pairs → 60 … 100', () => {
    const { percents, last } = trace(lastGame(CONFIG.C), rightMoves(5))
    expect(percents).toEqual([60, 70, 80, 90, 100])
    expect(last?.finished).toBe(true)
  })

  it('P-S10: Review only (B): pages 1→5 then the end page → 20, 40, 60, 80, 100', () => {
    let state = freshSession(5, CONFIG.B)
    const pages = reviewPages(state)
    const percents: number[] = []
    let last: SessionTransition | null = null
    for (let page = 0; page < pages.length; page += 1) {
      last = moveReview(state, pages, page, page + 1)
      state = last.state
      percents.push(percentOf(state))
    }
    expect(percents).toEqual([20, 40, 60, 80, 100])
    expect(last?.finished).toBe(true)
  })

  it('P-S11: one card: 20 per game, then Fill right → 100', () => {
    const before = playUntilLastStep(freshSession(1))
    expect(before.percents).toEqual([20, 40, 60, 80])
    const fill = trace(before.state, rightMoves(1))
    expect(fill.percents).toEqual([100])
    expect(fill.last?.finished).toBe(true)
  })

  it('P-S12: three cards: Fill right → 86, 93, 100 (integer division)', () => {
    expect(trace(lastGame(CONFIG.A, 3), rightMoves(3)).percents).toEqual([86, 93, 100])
  })

  it('P-S13: a window of 10 cards (taken from 30): the denominator is the window; Fill right on card 1 → 82', () => {
    expect(trace(lastGame(CONFIG.A, 10), rightMoves(1)).percents).toEqual([82])
  })

  it('P-S14: an empty queue is 0, no division by zero', () => {
    const empty = { ...freshSession(1), queue: [] as string[] }
    expect(percentOf(empty)).toBe(0)
  })

  it('P-S15: the games done come from the snapshot\'s `steps`: Guess of configuration A opens at 40, also once reopened', () => {
    const state = { ...freshSession(5), currentStep: 'guess' as const }
    expect(percentOf(state)).toBe(40)
    expect(percentOf(reopened(state))).toBe(40)
  })

  it('P-S16: a card that already had a Fill row before is counted when it passes Fill in this session → 84', () => {
    expect(trace(lastGame(CONFIG.A), rightMoves(1)).percents).toEqual([84])
  })
})

describe('sessionLearningPercent: Review (§4.2)', () => {
  const reviewOnly = () => freshSession(5, CONFIG.B)
  const step = (from: number, to: number): Move => (state) => moveReview(state, reviewPages(freshSession(5, CONFIG.B)), from, to)

  it('P-R01: nothing counted until a card is left', () => {
    expect(percentOf(reviewOnly())).toBe(0)
    expect(percentOf(reopened(reviewOnly()))).toBe(0)
  })

  it('P-R02: to page 3 and back to 2 → 20, 40, 60 (the card just left counts)', () => {
    expect(trace(reviewOnly(), [step(0, 1), step(1, 2), step(2, 1)]).percents).toEqual([20, 40, 60])
  })

  it('P-R03: to 3, back to 2, to 3 again → 20, 40, 60, 60 (a card counts once)', () => {
    expect(trace(reviewOnly(), [step(0, 1), step(1, 2), step(2, 1), step(1, 2)]).percents).toEqual([20, 40, 60, 60])
  })

  it('P-R04: on page 2, saving an edit of the card counts it (AC-R14) → 20 then 40', () => {
    const first = step(0, 1)(reviewOnly())
    const pages = reviewPages(freshSession(5, CONFIG.B))
    const counted = countReviewPage(first.state, pages, 1)
    expect([percentOf(first.state), percentOf(counted.state)]).toEqual([20, 40])
  })

  it('P-R06: window of 10, seven pages seen (70); closing and reopening keeps 70 (the denominator is the window, not the pages)', () => {
    let state = freshSession(10, CONFIG.B)
    const pages = reviewPages(state)
    for (let page = 0; page < 7; page += 1) state = moveReview(state, pages, page, page + 1).state
    expect(percentOf(state)).toBe(70)
    expect(percentOf(reopened(state))).toBe(70)
  })

  it('P-R07: Review as the first of five games: each page swiped moves the bar → 0, 4, 8, 12, 16, 20', () => {
    let state = freshSession(5)
    const pages = reviewPages(state)
    const percents: number[] = [percentOf(state)]
    for (let page = 0; page < pages.length; page += 1) {
      state = moveReview(state, pages, page, page + 1).state
      percents.push(percentOf(state))
    }
    expect(percents).toEqual([0, 4, 8, 12, 16, 20])
    expect(state.currentStep).toBe('match')
  })
})

describe('sessionLearningPercent: Match (§4.3)', () => {
  const matchState = () => lastGame(CONFIG.C)

  it('P-M01: a wrong pairing does not move the bar, the right one does → 50, 60', () => {
    const wrongPair: Move = (value) => answerMatch(value, cardId(1), false)
    const rightPair: Move = (value) => answerMatch(value, cardId(1), true)
    expect(trace(matchState(), [wrongPair, rightPair]).percents).toEqual([50, 60])
  })

  it('P-M02: seven cards, block of 5 then block of 2 → 57, 64, 71, 78, 85, 92, 100', () => {
    const { percents, last } = trace(lastGame(CONFIG.C, 7), rightMoves(7))
    expect(percents).toEqual([57, 64, 71, 78, 85, 92, 100])
    expect(last?.finished).toBe(true)
  })

  it('P-M03 (domain half): two pairs matched (70); closing and reopening keeps 70 and the matched cards', () => {
    const { state } = trace(matchState(), rightMoves(2))
    const again = reopened(state)
    expect(percentOf(state)).toBe(70)
    expect(percentOf(again)).toBe(70)
    expect(Object.keys(again.results.match ?? {})).toHaveLength(2)
  })

  it('P-M04: Match as the second of five games: each right pair moves the bar → 24, 28, 32, 36, 40', () => {
    const state = { ...freshSession(5), currentStep: 'match' as const }
    expect(percentOf(state)).toBe(20)
    expect(trace(state, rightMoves(5)).percents).toEqual([24, 28, 32, 36, 40])
  })
})

describe('sessionLearningPercent: Guess (§4.4)', () => {
  const guessLast = () => lastGame(CONFIG.G)
  const guessInA = () => ({ ...freshSession(5), currentStep: 'guess' as const })
  const wrongTap: Move = (state) => answerGuess(state, 'wrong', false)
  const rightTapAfterWrong: Move = (state) => answerGuess(state, 'correct', true)

  it('P-G01: last game: card 1 wrong, wrong, right → 66, 66, 73 (counted at its first right answer, Q-P1)', () => {
    expect(trace(guessLast(), [wrongTap, wrongTap, rightTapAfterWrong]).percents).toEqual([66, 66, 73])
  })

  it('P-G02: last game: cards 2..5 right → 100 while card 1 still waits in the replay; the replay right → finished at 100', () => {
    const first = trace(guessLast(), [wrongTap, rightTapAfterWrong, right, right, right, right])
    expect(first.percents).toEqual([66, 73, 80, 86, 93, 100])
    expect(first.last?.finished).toBe(false)
    expect(first.state.replaying).toBe(true)
    const replay = trace(first.state, [right])
    expect(replay.percents).toEqual([100])
    expect(replay.last?.finished).toBe(true)
  })

  it('P-G03: last game: in the replay, card 1 wrong then right keeps 100, 100, 100', () => {
    const first = trace(guessLast(), [wrongTap, rightTapAfterWrong, right, right, right, right])
    const replay = trace(first.state, [wrongTap, (state) => answerGuess(state, 'correct', true), right])
    expect(replay.percents).toEqual([100, 100, 100])
    expect(replay.last?.finished).toBe(true)
  })

  it('P-G04: last game: a wrong tap, closing and reopening, then the right one → 66, 66, 73', () => {
    const afterWrong = trace(guessLast(), [wrongTap])
    const reopenedState = reopened(afterWrong.state)
    expect(percentOf(reopenedState)).toBe(66)
    expect(trace(reopenedState, [(state) => answerGuess(state, 'correct', false)]).percents).toEqual([73])
  })

  it('P-G05: before the last game: right answers move the bar → 44 … 60; a card sent to the replay counts once it passes there', () => {
    expect(trace(guessInA(), rightMoves(5)).percents).toEqual([44, 48, 52, 56, 60])
    const first = trace(guessInA(), [wrongTap, rightTapAfterWrong, right, right, right, right])
    expect(first.percents).toEqual([40, 40, 44, 48, 52, 56])
    expect(first.state.replaying).toBe(true)
    const replay = trace(first.state, [right])
    expect(replay.percents).toEqual([60])
    expect(replay.state.currentStep).toBe('recall')
  })
})

describe('sessionLearningPercent: Recall (§4.5)', () => {
  const recallLast = () => lastGame(CONFIG.R)

  it('P-L01: "Forgot" on card 1 does not move the bar (it is not an answer that passes the game) → 75', () => {
    expect(trace(recallLast(), [wrongAnswer]).percents).toEqual([75])
  })

  it('P-L03: last game: card 1 wrong, 2..5 right; replay: wrong then right → 75, 80, 85, 90, 95, 95, 100', () => {
    const first = trace(recallLast(), [wrongAnswer, right, right, right, right])
    expect(first.percents).toEqual([75, 80, 85, 90, 95])
    const replay = trace(first.state, [wrongAnswer, right])
    expect(replay.percents).toEqual([95, 100])
    expect(replay.last?.finished).toBe(true)
  })

  it('P-L05: Recall as the fourth of five games: right answers move the bar → 64 … 80', () => {
    const state = { ...freshSession(5), currentStep: 'recall' as const }
    expect(percentOf(state)).toBe(60)
    expect(trace(state, rightMoves(5)).percents).toEqual([64, 68, 72, 76, 80])
  })

  it('P-X03: last game: 1 and 3 "Forgot", others right; replay 1 right, 3 wrong, 3 right → 75, 80, 80, 85, 90, 95, 95, 100', () => {
    const first = trace(recallLast(), [wrongAnswer, right, wrongAnswer, right, right])
    expect(first.percents).toEqual([75, 80, 80, 85, 90])
    const replay = trace(first.state, [right, wrongAnswer, right])
    expect(replay.percents).toEqual([95, 95, 100])
    expect(replay.last?.finished).toBe(true)
  })
})

describe('sessionLearningPercent: Fill as last game (§4.6, §4.7)', () => {
  const fillState = () => lastGame(CONFIG.A)

  it('P-F01: five cards right → 84, 88, 92, 96, 100', () => {
    expect(trace(fillState(), rightMoves(5)).percents).toEqual([84, 88, 92, 96, 100])
  })

  it('P-F02: card 1 wrong, "Try again" (nothing recorded), then right → 80, 84; card 1 is queued to be asked again', () => {
    const { percents, state } = trace(fillState(), [retryUnrecorded, right])
    expect(percents).toEqual([80, 84])
    expect(state.replayQueue).toContain(cardId(1))
  })

  it('P-F03: card 1 "Show answer" then "Try again" (recorded wrong), then right → 80, 84 (APK, BR-TYPE-017)', () => {
    expect(trace(fillState(), [retryRecorded, right]).percents).toEqual([80, 84])
  })

  it('P-F05: "I forgot" on a card not yet learned (first pass) does not move the bar and the card is not in learned', () => {
    const { percents, state } = trace(fillState(), [forget])
    expect(percents).toEqual([80])
    expect(learnedOf(state)).not.toContain(cardId(1))
  })

  it('P-F06: cards 1 and 2 retried, 3..5 right → 100 with 1, 2 in the replay; "I forgot" on card 1 → 96 and the session goes on', () => {
    const first = trace(fillState(), [retryUnrecorded, right, retryUnrecorded, right, right, right, right])
    expect(first.percents.slice(-1)).toEqual([100])
    const afterForget = trace(first.state, [forget])
    expect(afterForget.percents).toEqual([96])
    expect(learnedOf(afterForget.state)).toHaveLength(4)
  })

  it('P-F06 (finish): the last card forgotten in the replay finishes the session; the function still says the real 96', () => {
    const first = trace(fillState(), [retryUnrecorded, right, right, right, right, right])
    expect(first.percents.slice(-1)).toEqual([100])
    const afterForget = trace(first.state, [forget])
    expect(afterForget.last?.finished).toBe(true)
    expect(afterForget.percents).toEqual([96])
    expect(learnedOf(afterForget.state)).toHaveLength(4)
  })

  it('P-F07 (domain half): after "I forgot" in the replay the bar is 96 and stays 96 once the snapshot is reopened', () => {
    const first = trace(fillState(), [retryUnrecorded, right, retryUnrecorded, right, right, right, right])
    const afterForget = trace(first.state, [forget])
    expect(afterForget.last?.finished).toBe(false)
    expect(percentOf(afterForget.state)).toBe(96)
    expect(percentOf(reopened(afterForget.state))).toBe(96)
  })

  it('P-F09: "I forgot" in the replay on a card that was never right leaves the bar as it is', () => {
    const first = trace(fillState(), [retryUnrecorded, right, right, right, right])
    const before = first.percents.slice(-1)[0]!
    const afterForget = trace(first.state, [forget])
    expect(afterForget.percents[0]).toBe(before)
  })

  it('P-X01: as each of the five games opens the bar says the games done: 0, 20, 40, 60, 80', () => {
    let state = freshSession(5)
    const openings: number[] = [percentOf(state)]
    let step = state.currentStep
    for (let guard = 0; guard < 100 && !(state.currentStep === 'fill'); guard += 1) {
      state = answerRight(state).state
      if (state.currentStep !== step) {
        step = state.currentStep
        openings.push(percentOf(state))
      }
    }
    expect(openings).toEqual([0, 20, 40, 60, 80])
  })

  it('P-X02: Fill: cards 1 and 3 retried then right, 2, 4, 5 right → 84 … 100; the replay of 1 and 3 keeps 100, 100', () => {
    const first = trace(fillState(), [retryUnrecorded, right, right, retryUnrecorded, right, right, right])
    expect(first.percents).toEqual([80, 84, 88, 88, 92, 96, 100])
    const replay = trace(first.state, [right, right])
    expect(replay.percents).toEqual([100, 100])
    expect(replay.last?.finished).toBe(true)
  })
})

describe('sessionLearningPercent: whole window and properties (§4.9)', () => {
  it('one window from createNewLearningState to finished: 4 points per card through four games, then 84, 88, 88, 92, 96, 100', () => {
    const state = createNewLearningState('11111111-1111-4111-8111-111111111111', cards(5))
    expect(percentOf(state)).toBe(0)
    const before = playUntilLastStep(state)
    expect(before.percents.at(-1)).toBe(80)
    const fill = trace(before.state, [right, right, wrongAnswer, right, right])
    expect(fill.percents).toEqual([84, 88, 88, 92, 96])
    expect(fill.last?.finished).toBe(false)
    const replay = trace(fill.state, [right])
    expect(replay.percents).toEqual([100])
    expect(replay.last?.finished).toBe(true)
  })

  it('P-E07: for random sequences of answers 0 ≤ x ≤ 100, and x only drops on "I forgot" of a learned card', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = mulberry32(seed)
      const configs = [CONFIG.A, CONFIG.B, CONFIG.C, CONFIG.G, CONFIG.R]
      const config = configs[Math.floor(random() * configs.length)]!
      let state = freshSession(1 + Math.floor(random() * 9), config)
      for (let step = 0; step < 200; step += 1) {
        const learnedBefore = new Set(learnedOf(state))
        const percentBefore = percentOf(state)
        const forgotten: string[] = []
        const transition = randomMove(state, random, forgotten)
        state = transition.state
        const percent = percentOf(state)
        expect(percent, `seed ${seed} step ${step}`).toBeGreaterThanOrEqual(0)
        expect(percent, `seed ${seed} step ${step}`).toBeLessThanOrEqual(100)
        if (percent < percentBefore) expect(forgotten.some((id) => learnedBefore.has(id)), `seed ${seed} step ${step} dropped`).toBe(true)
        if (transition.finished) break
      }
    }
  })
})

function mulberry32(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomMove(state: NewLearningState, random: () => number, forgotten: string[]): SessionTransition {
  const good = random() < 0.7
  switch (state.currentStep) {
    case 'review':
      return answerRight(state)
    case 'match': {
      const matched = state.results.match ?? {}
      const open = state.queue.slice(Math.floor(state.position / 5) * 5, Math.floor(state.position / 5) * 5 + 5).filter((id) => matched[id] !== 'correct')
      return answerMatch(state, open[Math.floor(random() * open.length)]!, good)
    }
    case 'guess':
      return answerGuess(state, good ? 'correct' : 'wrong', random() < 0.5)
    case 'recall':
      return answerQuestion(state, good ? 'correct' : 'wrong', random() < 0.5)
    default: {
      const pick = random()
      if (pick < 0.12) {
        const result = forget(state)
        forgotten.push(result.forgotCardId)
        return result
      }
      if (pick < 0.3) return retryUnrecorded(state)
      if (pick < 0.4) return retryRecorded(state)
      return answerQuestion(state, good ? 'correct' : 'wrong', random() < 0.5)
    }
  }
}

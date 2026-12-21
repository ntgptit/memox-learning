import { describe, expect, it } from 'vitest'

import { answerInRound, forgetInRound, roundProgress, roundScore, startReviewRound, type ReviewAnswerKind, type ReviewRoundState } from './review-round'

const ids = ['a', 'b', 'c']

function answer(state: ReviewRoundState, outcome: ReviewAnswerKind, options: { stay?: boolean; countDay?: boolean } = {}) {
  return answerInRound(state, { cardId: state.current!, outcome, stay: options.stay ?? false, ...(options.countDay === undefined ? {} : { countDay: options.countDay }) })
}

describe('review round', () => {
  it('starts on the first card, with an empty replay and nothing counted (AC-RR9)', () => {
    const state = startReviewRound(ids)
    expect(state).toMatchObject({ position: 0, current: 'a', replayQueue: [], firstOutcome: {} })
    expect(state.everWrong.size).toBe(0)
    expect(startReviewRound([]).current).toBeNull()
  })

  it('ends after one pass when everything is right: one full record per card (AC-RR3)', () => {
    let state = startReviewRound(ids)
    const records: string[] = []
    let finished = false
    while (!finished) {
      const step = answer(state, 'correct')
      records.push(step.record)
      state = step.state
      finished = step.finished
    }
    expect(records).toEqual(['full', 'full', 'full'])
    expect(state.current).toBeNull()
    expect(roundScore(state)).toEqual({ remembered: 3, forgot: 0 })
  })

  it('asks wrong cards again after the first pass, in the order they went wrong (AC-RR1)', () => {
    let state = startReviewRound(ids)
    state = answer(state, 'wrong').state
    state = answer(state, 'correct').state
    const third = answer(state, 'wrong')
    expect(third.finished).toBe(false)
    expect(third.state).toMatchObject({ current: 'a', replayQueue: ['c'] })
    const a = answer(third.state, 'correct')
    expect(a).toMatchObject({ record: 'day_only', finished: false, state: { current: 'c', replayQueue: [] } })
    const c = answer(a.state, 'correct')
    expect(c).toMatchObject({ record: 'day_only', finished: true, state: { current: null } })
  })

  it('a card wrong again in the replay goes to the back (AC-RR2)', () => {
    let state = startReviewRound(['a', 'b'])
    state = answer(state, 'wrong').state
    state = answer(state, 'wrong').state
    expect(state).toMatchObject({ current: 'a', replayQueue: ['b'] })
    state = answer(state, 'wrong').state
    expect(state).toMatchObject({ current: 'b', replayQueue: ['a'] })
    state = answer(state, 'correct').state
    expect(state).toMatchObject({ current: 'a', replayQueue: [] })
    expect(answer(state, 'correct').finished).toBe(true)
  })

  it('applies the mode once: the first answer is full, every answer after the card was wrong is day_only (AC-RR3, AC-RR4)', () => {
    let state = startReviewRound(['a', 'b'])
    const first = answer(state, 'wrong', { stay: true })
    expect(first.record).toBe('full')
    state = first.state
    expect(state.current).toBe('a')
    expect(answer(state, 'wrong', { stay: true }).record).toBe('day_only')
    const right = answer(state, 'correct')
    expect(right.record).toBe('day_only')
    expect(right.state.current).toBe('b')
    const second = answer(right.state, 'correct')
    expect(second.record).toBe('full')
    expect(second.state).toMatchObject({ current: 'a', replayQueue: [] })
  })

  it('stay keeps the card, queues it once, and does not move the position (AC-RR5)', () => {
    const state = startReviewRound(ids)
    const stayed = answer(state, 'wrong', { stay: true })
    expect(stayed).toMatchObject({ finished: false, state: { position: 0, current: 'a', replayQueue: ['a'] } })
    const again = answer(stayed.state, 'wrong', { stay: true })
    expect(again.state.replayQueue).toEqual(['a'])
    let next = answer(again.state, 'correct').state
    next = answer(next, 'correct').state
    next = answer(next, 'correct').state
    expect(next).toMatchObject({ current: 'a', replayQueue: [] })
  })

  it('stay in the replay re-queues the card after it was taken off, once, at the back', () => {
    let state = startReviewRound(['a', 'b'])
    state = answer(state, 'wrong').state
    state = answer(state, 'correct').state
    expect(state).toMatchObject({ current: 'a', replayQueue: [] })
    const stayed = answer(state, 'wrong', { stay: true })
    expect(stayed.state).toMatchObject({ current: 'a', replayQueue: ['a'] })
    const moved = answer(stayed.state, 'correct')
    expect(moved).toMatchObject({ finished: false, state: { current: 'a', replayQueue: [] } })
  })

  it('Fill "Show answer" then "Try again": first time full with the day left to the caller, later none (BR-TYPE-018)', () => {
    let state = startReviewRound(['a', 'b'])
    const first = answer(state, 'wrong', { stay: true, countDay: false })
    expect(first.record).toBe('full')
    state = first.state
    expect(answer(state, 'wrong', { stay: true, countDay: false }).record).toBe('none')
    expect(answer(state, 'wrong', { stay: true }).record).toBe('day_only')
  })

  it('progress shows n / N in the first pass and N / N in the replay and at the end (AC-RR6)', () => {
    let state = startReviewRound(ids)
    expect(roundProgress(state)).toEqual({ shown: 1, total: 3 })
    state = answer(state, 'wrong').state
    expect(roundProgress(state)).toEqual({ shown: 2, total: 3 })
    state = answer(answer(state, 'correct').state, 'correct').state
    expect(state.current).toBe('a')
    expect(roundProgress(state)).toEqual({ shown: 3, total: 3 })
    state = answer(state, 'correct').state
    expect(roundProgress(state)).toEqual({ shown: 3, total: 3 })
    expect(roundProgress(startReviewRound([]))).toEqual({ shown: 0, total: 0 })
  })

  it('the score counts each card by its first answer: remembered + forgot = N (AC-RR7)', () => {
    let state = startReviewRound(ids)
    state = answer(state, 'wrong').state
    state = answer(state, 'correct').state
    state = answer(state, 'wrong').state
    state = answer(state, 'correct').state
    state = answer(state, 'wrong').state
    state = answer(state, 'correct').state
    expect(roundScore(state)).toEqual({ remembered: 1, forgot: 2 })
  })

  it('refuses an answer for a card that is not on screen, or after the end', () => {
    const state = startReviewRound(ids)
    expect(() => answerInRound(state, { cardId: 'b', outcome: 'correct', stay: false })).toThrow(RangeError)
    const done = answer(startReviewRound(['a']), 'correct').state
    expect(() => answerInRound(done, { cardId: 'a', outcome: 'correct', stay: false })).toThrow(RangeError)
  })

  it('a new round has nothing left from the last (AC-RR9)', () => {
    const played = answer(startReviewRound(ids), 'wrong').state
    expect(played.replayQueue).toEqual(['a'])
    const fresh = startReviewRound(ids)
    expect(fresh.replayQueue).toEqual([])
    expect(fresh.everWrong.size).toBe(0)
    expect(played.everWrong.size).toBe(1)
  })

  describe('forgetInRound ("I forgot this word")', () => {
    it('moves on without an answer: not queued, nothing recorded, counted as forgotten on the end screen', () => {
      const state = startReviewRound(ids)
      const forgot = forgetInRound(state, 'a', 'recall')
      expect(forgot).toMatchObject({ finished: false, state: { current: 'b', position: 1, replayQueue: [] } })
      expect(forgot.state.everWrong.size).toBe(0)
      expect(roundScore(forgot.state)).toEqual({ remembered: 0, forgot: 1 })
    })

    it('a card already in the replay queue stays there for Guess and Recall, leaves it for Fill (AC-AU3e); an earlier first answer is kept', () => {
      let state = startReviewRound(['a', 'b'])
      state = answer(state, 'wrong', { stay: true }).state
      for (const game of ['guess', 'recall'] as const) {
        const forgot = forgetInRound(state, 'a', game)
        expect(forgot.state).toMatchObject({ current: 'b', replayQueue: ['a'] })
        expect(forgot.state.firstOutcome).toEqual({ a: 'wrong' })
        expect(answer(forgot.state, 'correct').state).toMatchObject({ current: 'a' })
      }
      const fill = forgetInRound(state, 'a', 'fill')
      expect(fill.state).toMatchObject({ current: 'b', replayQueue: [] })
      expect(answer(fill.state, 'correct').finished).toBe(true)
    })

    it('in the replay it ends the round when it was the last card; refuses a card not on screen', () => {
      let state = startReviewRound(['a'])
      state = answer(state, 'wrong').state
      expect(state.current).toBe('a')
      expect(forgetInRound(state, 'a', 'recall')).toMatchObject({ finished: true, state: { current: null } })
      expect(() => forgetInRound(state, 'b', 'recall')).toThrow(RangeError)
    })
  })
})

describe('review round: "n / N" through a round (P-V01..V05, P-V09)', () => {
  const shown = (state: ReviewRoundState) => {
    const { shown: n, total } = roundProgress(state)
    return `${n}/${total}`
  }
  const barFill = (state: ReviewRoundState) => {
    const { shown: n, total } = roundProgress(state)
    return Math.floor((100 * (n - 1)) / total)
  }

  it.each(['Ôn tập', 'Ôn sớm', 'Một game'])('P-V01/P-V09 (%s): Guess, 4 cards, all right: 1/4 (0) → 2/4 (25) → 3/4 (50) → 4/4 (75) → finished', () => {
    let state = startReviewRound(['a', 'b', 'c', 'd'])
    const seen = [`${shown(state)}:${barFill(state)}`]
    let finished = false
    while (!finished) {
      const step = answer(state, 'correct')
      state = step.state
      finished = step.finished
      if (!finished) seen.push(`${shown(state)}:${barFill(state)}`)
    }
    expect(seen).toEqual(['1/4:0', '2/4:25', '3/4:50', '4/4:75'])
    expect(state.current).toBeNull()
  })

  it('P-V02: Guess, 4 cards, card 2 wrong then right: 1/4 → 2/4 → 2/4 → 3/4 → 4/4 → replay 4/4 (bar 75) → finished', () => {
    let state = startReviewRound(['a', 'b', 'c', 'd'])
    const seen = [shown(state)]
    state = answer(state, 'correct').state
    seen.push(shown(state))
    state = answer(state, 'wrong', { stay: true }).state
    seen.push(shown(state))
    state = answer(state, 'correct').state
    seen.push(shown(state))
    state = answer(state, 'correct').state
    seen.push(shown(state))
    const lastOfFirstPass = answer(state, 'correct')
    state = lastOfFirstPass.state
    seen.push(shown(state))
    expect(state).toMatchObject({ current: 'b', replayQueue: [] })
    expect(barFill(state)).toBe(75)
    expect(seen).toEqual(['1/4', '2/4', '2/4', '3/4', '4/4', '4/4'])
    expect(answer(state, 'correct').finished).toBe(true)
  })

  it('P-V03: Recall, 3 cards, card 1 forgotten; replay: forgotten then right: 1/3 → 2/3 → 3/3 → 3/3 → 3/3 → finished', () => {
    let state = startReviewRound(['a', 'b', 'c'])
    const seen = [shown(state)]
    for (const outcome of ['wrong', 'correct', 'correct', 'wrong'] as const) {
      state = answer(state, outcome).state
      seen.push(shown(state))
    }
    const last = answer(state, 'correct')
    expect(seen).toEqual(['1/3', '2/3', '3/3', '3/3', '3/3'])
    expect(last.finished).toBe(true)
  })

  it('P-V04: Fill, 3 cards, card 1 "Try again": 1/3 → 1/3 → (right) 2/3', () => {
    let state = startReviewRound(['a', 'b', 'c'])
    const seen = [shown(state)]
    state = answer(state, 'wrong', { stay: true }).state
    seen.push(shown(state))
    state = answer(state, 'correct').state
    seen.push(shown(state))
    expect(seen).toEqual(['1/3', '1/3', '2/3'])
  })

  it('P-V05: Guess, 3 cards, card 2 "I forgot": 1/3 → 2/3 → 3/3', () => {
    let state = startReviewRound(['a', 'b', 'c'])
    const seen = [shown(state)]
    state = answer(state, 'correct').state
    seen.push(shown(state))
    state = forgetInRound(state, 'b', 'guess').state
    seen.push(shown(state))
    expect(seen).toEqual(['1/3', '2/3', '3/3'])
    expect(answer(state, 'correct').finished).toBe(true)
  })
})

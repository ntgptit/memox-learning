import { describe, expect, it } from 'vitest'

import cases from './__fixtures__/new-learning-state-v3-cases.json'
import v4Cases from './__fixtures__/new-learning-state-v4-cases.json'
import { CONFIG, DECK, cardId, cards, freshSession, learnedOf, percentOf, playUntilLastStep } from '../../../../tests/study-progress'
import { NEW_LEARNING_STATE_VERSION, createNewLearningState, currentCardOf, currentStepProgress, parseStudySessionState, sameScope, scopeOf } from './session-state'

describe('New Learning snapshot v3 (shared cases with the SQL validator)', () => {
  it.each(cases)('$name -> valid=$valid', ({ state, valid }) => {
    const result = parseStudySessionState('new_learning', 3, state)
    expect(result.ok, result.ok ? '' : result.error.join('; ')).toBe(valid)
  })
})

describe('New Learning snapshot v4 (shared cases with the SQL validator)', () => {
  it.each(v4Cases)('$name -> valid=$valid', ({ state, valid }) => {
    const result = parseStudySessionState('new_learning', 4, state)
    expect(result.ok, result.ok ? '' : result.error.join('; ')).toBe(valid)
  })
})

describe('parseStudySessionState', () => {
  const validState = cases.find((testCase) => testCase.valid)?.state

  it('rejects unknown modes and versions, like the server', () => {
    expect(parseStudySessionState('repeat', 1, validState).ok).toBe(false)
    expect(parseStudySessionState('new_learning', 5, validState).ok).toBe(false)
    expect(parseStudySessionState('new_learning', 1, validState).ok).toBe(false)
    expect(parseStudySessionState('new_learning', 2, validState).ok).toBe(false)
  })

  it('explains why a snapshot is invalid', () => {
    const result = parseStudySessionState('new_learning', 3, { ...validState, position: 9, pending: null })
    expect(result).toEqual({ ok: false, error: ['position: Position is outside the queue'] })
  })
})

describe('createNewLearningState', () => {
  it('starts at Review, first card, round 1, with nothing answered', () => {
    const state = createNewLearningState('11111111-1111-4111-8111-111111111111', [
      '33333333-3333-4333-8333-333333333331',
      '33333333-3333-4333-8333-333333333332',
    ])
    expect(state).toMatchObject({ currentStep: 'review', position: 0, replayQueue: [], replaying: false, pending: null, results: {} })
    expect(state.steps).toEqual(['review', 'match', 'guess', 'recall', 'fill'])
  })

  it('keeps only the enabled games, in flow order', () => {
    const state = createNewLearningState('11111111-1111-4111-8111-111111111111', ['33333333-3333-4333-8333-333333333331'], ['fill', 'match'])
    expect(state).toMatchObject({ steps: ['match', 'fill'], currentStep: 'match' })
  })

  it('refuses an empty queue', () => {
    expect(() => createNewLearningState('11111111-1111-4111-8111-111111111111', [])).toThrow()
  })

  it('stores a deck as its id and the root as its language pair', () => {
    const queue = ['33333333-3333-4333-8333-333333333331']
    expect(createNewLearningState('11111111-1111-4111-8111-111111111111', queue)).toMatchObject({ deckId: '11111111-1111-4111-8111-111111111111', languagePair: null })
    expect(createNewLearningState({ firstLanguageId: 3, secondLanguageId: 7 }, queue)).toMatchObject({ deckId: null, languagePair: { firstLanguageId: 3, secondLanguageId: 7 } })
  })
})

describe('scopeOf / sameScope', () => {
  const DECK = '11111111-1111-4111-8111-111111111111'
  const PAIR = { firstLanguageId: 3, secondLanguageId: 7 }
  const queue = ['33333333-3333-4333-8333-333333333331']

  it('reads back the scope a snapshot was started with', () => {
    expect(scopeOf(createNewLearningState(DECK, queue))).toBe(DECK)
    expect(scopeOf(createNewLearningState(PAIR, queue))).toEqual(PAIR)
  })

  it('matches a deck by id and the root by its ordered pair', () => {
    expect(sameScope(DECK, DECK)).toBe(true)
    expect(sameScope(DECK, '22222222-2222-4222-8222-222222222222')).toBe(false)
    expect(sameScope({ ...PAIR }, PAIR)).toBe(true)
    expect(sameScope({ firstLanguageId: 7, secondLanguageId: 3 }, PAIR)).toBe(false)
    expect(sameScope(DECK, PAIR)).toBe(false)
    expect(sameScope(PAIR, DECK)).toBe(false)
    expect(sameScope(null, PAIR)).toBe(false)
  })
})

describe('currentCardOf', () => {
  const queue = ['a', 'b', 'c']
  it('reads the queue during the first pass and the replay head afterwards', () => {
    expect(currentCardOf({ queue, position: 1, replayQueue: ['c'], replaying: false })).toBe('b')
    expect(currentCardOf({ queue, position: 2, replayQueue: ['c', 'a'], replaying: true })).toBe('c')
  })
})

describe('currentStepProgress', () => {
  const queue = ['a', 'b', 'c']
  it('counts the first pass by position and the replay by cards no longer waiting', () => {
    expect(currentStepProgress({ queue, position: 1, replayQueue: [], replaying: false })).toEqual({ done: 1, total: 3 })
    expect(currentStepProgress({ queue, position: 2, replayQueue: ['b'], replaying: true })).toEqual({ done: 2, total: 3 })
  })
})

describe('snapshot v4 `learned` (T-PG3)', () => {
  const atFill = (count = 5) => playUntilLastStep(freshSession(count, CONFIG.A)).state
  const v4 = (state: ReturnType<typeof atFill>, learned: string[]) => ({ ...state, learned })

  it('the stored version is 4', () => {
    expect(NEW_LEARNING_STATE_VERSION).toBe(4)
  })

  it('P-Z01: a v4 snapshot at Fill with two cards learned parses and the bar reads 88 (four games done + 2 of 5), before and after reopening', () => {
    const raw = v4(atFill(), [cardId(1), cardId(2)])
    const parsed = parseStudySessionState('new_learning', 4, JSON.parse(JSON.stringify(raw)))
    expect(parsed.ok, parsed.ok ? '' : parsed.error.join('; ')).toBe(true)
    if (parsed.ok) {
      expect(learnedOf(parsed.value)).toEqual([cardId(1), cardId(2)])
      expect(percentOf(parsed.value)).toBe(88)
    }
  })

  it('P-Z02: a v4 snapshot at Guess reads 40 (Review and Match done, learned empty before the last game)', () => {
    const atGuess = { ...freshSession(5), currentStep: 'guess' as const, results: { review: Object.fromEntries(cards(5).map((id) => [id, 'correct'])) } }
    const parsed = parseStudySessionState('new_learning', 4, { ...atGuess, learned: [] })
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(percentOf(parsed.value)).toBe(40)
  })

  it('P-Z03: a v4 snapshot in the Fill replay with four cards learned reads 96 and is still replaying', () => {
    const base = atFill()
    const replaying = { ...base, position: 4, replaying: true, replayQueue: [cardId(1)] }
    const parsed = parseStudySessionState('new_learning', 4, v4(replaying, [cardId(2), cardId(3), cardId(4), cardId(5)]))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.value.replaying).toBe(true)
      expect(percentOf(parsed.value)).toBe(96)
    }
  })

  it('P-Z13: an open v3 session at Fill is read as v4 with learned = the cards right in Fill ({1, 3}) → 88', () => {
    const base = atFill()
    const raw = { ...base, position: 3, replayQueue: [cardId(2)], results: { ...base.results, fill: { [cardId(1)]: 'correct', [cardId(2)]: 'wrong', [cardId(3)]: 'correct' } } }
    const parsed = parseStudySessionState('new_learning', 3, raw)
    expect(parsed.ok, parsed.ok ? '' : parsed.error.join('; ')).toBe(true)
    if (parsed.ok) {
      expect([...learnedOf(parsed.value)].sort()).toEqual([cardId(1), cardId(3)])
      expect(percentOf(parsed.value)).toBe(88)
    }
  })

  it('P-Z14: an open v3 session at Guess is read as v4 with learned empty → 40', () => {
    const atGuess = { ...freshSession(5), currentStep: 'guess' as const, results: { review: Object.fromEntries(cards(5).map((id) => [id, 'correct'])), match: Object.fromEntries(cards(5).map((id) => [id, 'correct'])) } }
    const parsed = parseStudySessionState('new_learning', 3, atGuess)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(learnedOf(parsed.value)).toEqual([])
      expect(percentOf(parsed.value)).toBe(40)
    }
  })

  it('P-Z15: v4 rejects learned outside the queue, duplicates, and a non-empty learned before the last game (and accepts a valid one)', () => {
    const base = atFill()
    expect(parseStudySessionState('new_learning', 4, v4(base, [cardId(1)])).ok).toBe(true)
    const outside = parseStudySessionState('new_learning', 4, v4(base, [cardId(99)]))
    expect(outside.ok).toBe(false)
    const duplicate = parseStudySessionState('new_learning', 4, v4(base, [cardId(1), cardId(1)]))
    expect(duplicate.ok).toBe(false)
    const beforeLast = parseStudySessionState('new_learning', 4, { ...freshSession(5), currentStep: 'guess' as const, learned: [cardId(1)] })
    expect(beforeLast.ok).toBe(false)
  })
})

describe('snapshot of a fresh session', () => {
  it('P-S01/P-Z02: createNewLearningState starts at the first game with no result (0 %)', () => {
    const state = createNewLearningState(DECK, cards(5))
    expect(state).toMatchObject({ currentStep: 'review', position: 0, replayQueue: [], replaying: false, results: {} })
    expect(percentOf(state)).toBe(0)
  })
})

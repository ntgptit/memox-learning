import { sessionLearningPercent } from '@/features/study/domain/game-progress'
import {
  answerGuess,
  answerMatch,
  answerQuestion,
  answerReview,
  forgetFill,
  matchBlock,
  retryFill,
  type SessionTransition,
} from '@/features/study/domain/new-learning-session'
import type { NewLearningStep } from '@/features/study/domain/new-learning-flow'
import { NEW_LEARNING_STEPS } from '@/features/study/domain/new-learning-flow'
import { createNewLearningState, currentCardOf, type NewLearningState } from '@/features/study/domain/session-state'

/**
 * Helpers for the tests of the study progress bar ("x %", docs/product/features/study-progress-test-scenarios.md).
 * The product API they test is not all there yet (`sessionLearningPercent`, snapshot v4 `learned`); the helpers read it
 * by name so the test files typecheck before and after the product code lands.
 */
export const DECK = '11111111-1111-4111-8111-111111111111'
export const cardId = (index: number) => `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`
export const cards = (count: number) => Array.from({ length: count }, (_, index) => cardId(index + 1))

export const ALL_STEPS: readonly NewLearningStep[] = NEW_LEARNING_STEPS
/** Configurations of the spec (§4): A all five games, B Review only, C Review + Match, G up to Guess, R up to Recall. */
export const CONFIG = {
  A: ['review', 'match', 'guess', 'recall', 'fill'],
  B: ['review'],
  C: ['review', 'match'],
  G: ['review', 'match', 'guess'],
  R: ['review', 'match', 'guess', 'recall'],
} as const satisfies Record<string, readonly NewLearningStep[]>

export function lastStepOf(state: Pick<NewLearningState, 'steps'>): NewLearningStep {
  return state.steps[state.steps.length - 1]!
}

/** A fresh session over `count` cards with the games of `config`. */
export function freshSession(count: number, config: readonly NewLearningStep[] = CONFIG.A): NewLearningState {
  return createNewLearningState(DECK, cards(count), config)
}

export const hasSessionLearningPercent = () => typeof sessionLearningPercent === 'function'

/** The percentage the bar shows for a snapshot: `sessionLearningPercent(state)` (spec §2). */
export function percentOf(state: NewLearningState): number {
  return sessionLearningPercent(state)
}

/** `state.learned` of snapshot v4 (spec §2.1); empty while the field does not exist. */
export function learnedOf(state: NewLearningState): readonly string[] {
  return (state as unknown as { learned?: readonly string[] }).learned ?? []
}

/** A snapshot as the app stores and reads it back (JSON round trip, nothing in memory survives). */
export function reopened(state: NewLearningState): NewLearningState {
  return JSON.parse(JSON.stringify(state)) as NewLearningState
}

export function currentOf(state: NewLearningState): string {
  const id = currentCardOf(state)
  if (id === undefined) throw new Error('No current card')
  return id
}

/** One right answer for whatever the current game is (Review moves one page on; Match pairs the next open card). */
export function answerRight(state: NewLearningState): SessionTransition {
  switch (state.currentStep) {
    case 'review':
      return answerReview(state)
    case 'match': {
      const matched = state.results.match ?? {}
      const open = matchBlock(state).find((id) => matched[id] !== 'correct')
      if (open === undefined) throw new Error('Match block already complete')
      return answerMatch(state, open, true)
    }
    case 'guess':
      return answerGuess(state, 'correct', false)
    default:
      return answerQuestion(state, 'correct')
  }
}

/** Percent after every transition of `moves`, applied from `state`; also returns the last transition. */
export function trace(state: NewLearningState, moves: ReadonlyArray<(state: NewLearningState) => SessionTransition>) {
  const percents: number[] = []
  let current = state
  let last: SessionTransition | null = null
  for (const move of moves) {
    last = move(current)
    current = last.state
    percents.push(percentOf(current))
  }
  return { percents, state: current, last }
}

/** Right answers until the session reaches the first position of the last game; returns every percent seen on the way. */
export function playUntilLastStep(state: NewLearningState): { state: NewLearningState; percents: number[] } {
  const last = lastStepOf(state)
  const percents: number[] = []
  let current = state
  for (let guard = 0; current.currentStep !== last && guard < 1000; guard += 1) {
    current = answerRight(current).state
    percents.push(percentOf(current))
  }
  if (current.currentStep !== last) throw new Error('Never reached the last game')
  return { state: current, percents }
}

/** The five moves of the last game that answer the cards in order, right (the "good run" of the spec). */
export const rightMoves = (count: number) => Array.from({ length: count }, () => (state: NewLearningState) => answerRight(state))

export const retryUnrecorded = (state: NewLearningState) => retryFill(state, { recorded: false })
export const retryRecorded = (state: NewLearningState) => retryFill(state, { recorded: true })
export const forget = (state: NewLearningState) => forgetFill(state)
export const wrongAnswer = (state: NewLearningState) =>
  state.currentStep === 'guess' ? answerGuess(state, 'wrong', false) : answerQuestion(state, 'wrong')

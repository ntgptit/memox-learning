import { DomainError } from '@/shared/lib/errors'

import type { NewLearningStep } from './new-learning-flow'
import { currentCardOf, type NewLearningState } from './session-state'

export const MATCH_BLOCK_SIZE = 5

export type QuestionOutcome = 'correct' | 'wrong' | 'replay_unrecorded'

export interface SessionTransition {
  state: NewLearningState
  passedCardId: string | null
  finished: boolean
  answer: CountedAnswer | null
}

export interface CountedAnswer {
  cardId: string
  correct: boolean
}

function trackLearned<T extends SessionTransition>(before: NewLearningState, transition: T): T {
  const { passedCardId } = transition
  if (passedCardId === null || before.currentStep !== before.steps.at(-1) || before.learned.includes(passedCardId)) return transition
  return { ...transition, state: { ...transition.state, learned: [...before.learned, passedCardId] } }
}

export class SessionStepMismatchError extends DomainError {
  readonly code = 'study_session.step_mismatch'

  constructor(expected: string, actual: NewLearningStep) {
    super(`Expected a ${expected} answer, but the session is at ${actual}`)
  }
}

export class CardNotInBlockError extends DomainError {
  readonly code = 'study_session.card_not_in_block'

  constructor(cardId: string) {
    super(`Card ${cardId} is not an unmatched card of the current Match block`)
  }
}

export function matchBlock(state: Pick<NewLearningState, 'queue' | 'position'>): string[] {
  const start = Math.floor(state.position / MATCH_BLOCK_SIZE) * MATCH_BLOCK_SIZE
  return state.queue.slice(start, start + MATCH_BLOCK_SIZE)
}

export const REVIEW_MIN_PAGES = 5

export function reviewPages(state: Pick<NewLearningState, 'queue' | 'results'>): string[] {
  const counted = state.results.review ?? {}
  const pending = state.queue.filter((cardId) => !(cardId in counted))
  if (pending.length === 0) return []
  if (pending.length >= REVIEW_MIN_PAGES || state.queue.length < REVIEW_MIN_PAGES) return pending
  const filler = state.queue.filter((cardId) => cardId in counted).slice(0, REVIEW_MIN_PAGES - pending.length)
  return [...pending, ...filler]
}

export function moveReview(state: NewLearningState, pages: readonly string[], fromPage: number, toPage: number): SessionTransition {
  return trackLearned(state, moveReviewUntracked(state, pages, fromPage, toPage))
}

function moveReviewUntracked(state: NewLearningState, pages: readonly string[], fromPage: number, toPage: number): SessionTransition {
  assertStep(state, ['review'])
  if (Math.abs(toPage - fromPage) !== 1 || fromPage < 0 || fromPage >= pages.length || toPage < 0 || toPage > pages.length) {
    throw new RangeError(`Cannot move Review from page ${fromPage} to ${toPage} of ${pages.length}`)
  }
  const cardId = pages[fromPage]!
  const alreadyCounted = cardId in (state.results.review ?? {})
  const next = alreadyCounted ? { ...state, pending: null } : withResult(state, cardId, 'correct')
  const passedCardId = alreadyCounted ? null : cardId
  if (toPage === pages.length) return { ...completeStep(next, passedCardId), answer: null }
  const position = state.queue.indexOf(pages[toPage]!)
  return { state: { ...next, position: position < 0 ? state.position : position }, passedCardId, finished: false, answer: null }
}

export function countReviewPage(state: NewLearningState, pages: readonly string[], page: number): SessionTransition {
  return trackLearned(state, countReviewPageUntracked(state, pages, page))
}

function countReviewPageUntracked(state: NewLearningState, pages: readonly string[], page: number): SessionTransition {
  assertStep(state, ['review'])
  const cardId = pages[page]
  if (cardId === undefined || cardId in (state.results.review ?? {})) return { state, passedCardId: null, finished: false, answer: null }
  const position = state.queue.indexOf(cardId)
  return { state: { ...withResult(state, cardId, 'correct'), position: position < 0 ? state.position : position }, passedCardId: cardId, finished: false, answer: null }
}

export function skipFinishedReview(state: NewLearningState): SessionTransition | null {
  if (state.currentStep !== 'review' || reviewPages(state).length > 0) return null
  return { ...completeStep({ ...state, pending: null }, null), answer: null }
}

export function answerReview(state: NewLearningState): SessionTransition {
  return trackLearned(state, answerReviewUntracked(state))
}

function answerReviewUntracked(state: NewLearningState): SessionTransition {
  assertStep(state, ['review'])
  const cardId = requireCurrentCard(state)
  const next = withResult(state, cardId, 'correct')
  return { ...afterFirstPassMove({ ...next, position: state.position + 1 }, cardId), answer: null }
}

export function answerMatch(state: NewLearningState, cardId: string, correct: boolean): SessionTransition {
  return trackLearned(state, answerMatchUntracked(state, cardId, correct))
}

function answerMatchUntracked(state: NewLearningState, cardId: string, correct: boolean): SessionTransition {
  assertStep(state, ['match'])
  const block = matchBlock(state)
  const matched = state.results.match ?? {}
  if (!block.includes(cardId) || matched[cardId] === 'correct') throw new CardNotInBlockError(cardId)
  const answer = { cardId, correct }
  if (!correct) return { state: { ...state, pending: null }, passedCardId: null, finished: false, answer }

  const next = withResult(state, cardId, 'correct')
  const nextMatched = next.results.match ?? {}
  if (!block.every((id) => nextMatched[id] === 'correct')) return { state: next, passedCardId: cardId, finished: false, answer }
  const blockStart = Math.floor(state.position / MATCH_BLOCK_SIZE) * MATCH_BLOCK_SIZE
  return { ...afterFirstPassMove({ ...next, position: blockStart + block.length }, cardId), answer }
}

export type GuessOutcome = 'correct' | 'wrong'

export function answerGuess(state: NewLearningState, outcome: GuessOutcome, hadWrong: boolean): SessionTransition {
  return trackLearned(state, answerGuessUntracked(state, outcome, hadWrong))
}

function answerGuessUntracked(state: NewLearningState, outcome: GuessOutcome, hadWrong: boolean): SessionTransition {
  assertStep(state, ['guess'])
  const cardId = requireCurrentCard(state)
  const correct = outcome === 'correct'
  const answer = { cardId, correct }
  if (!correct) {
    const next = withResult(state, cardId, 'wrong')
    const replayQueue = state.replaying || state.replayQueue.includes(cardId) ? state.replayQueue : [...state.replayQueue, cardId]
    return { state: { ...next, replayQueue }, passedCardId: null, finished: false, answer }
  }
  const next = withResult(state, cardId, 'correct')
  if (!state.replaying) return { ...afterFirstPassMove({ ...next, position: state.position + 1 }, cardId), answer }
  const [, ...rest] = state.replayQueue
  const replayQueue = hadWrong ? [...rest, cardId] : rest
  if (replayQueue.length === 0) return { ...completeStep({ ...next, replayQueue }, cardId), answer }
  return { state: { ...next, replayQueue }, passedCardId: cardId, finished: false, answer }
}

export function answerQuestion(state: NewLearningState, outcome: QuestionOutcome, hadWrong = false): SessionTransition {
  return trackLearned(state, answerQuestionUntracked(state, outcome, hadWrong))
}

function answerQuestionUntracked(state: NewLearningState, outcome: QuestionOutcome, hadWrong = false): SessionTransition {
  assertStep(state, ['recall', 'fill'])
  const cardId = requireCurrentCard(state)
  const next = outcome === 'replay_unrecorded' ? { ...state, pending: null } : withResult(state, cardId, outcome)
  const answer = outcome === 'replay_unrecorded' ? null : { cardId, correct: outcome === 'correct' }
  return { ...questionMove(state, next, cardId, outcome === 'correct', hadWrong), answer }
}

export function retryFill(state: NewLearningState, options: { recorded: boolean }): SessionTransition {
  assertStep(state, ['fill'])
  const cardId = requireCurrentCard(state)
  const next = options.recorded ? withResult(state, cardId, 'wrong') : { ...state, pending: null }
  const replayQueue = state.replaying || state.replayQueue.includes(cardId) ? state.replayQueue : [...state.replayQueue, cardId]
  return { state: { ...next, replayQueue }, passedCardId: null, finished: false, answer: options.recorded ? { cardId, correct: false } : null }
}

export function forgetFill(state: NewLearningState): SessionTransition & { forgotCardId: string } {
  assertStep(state, ['fill'])
  const cardId = requireCurrentCard(state)
  const base = { ...state, pending: null, replayQueue: state.replayQueue.filter((id) => id !== cardId), learned: state.learned.filter((id) => id !== cardId) }
  if (state.replaying) {
    if (base.replayQueue.length === 0) return { ...completeStep(base, null), answer: null, forgotCardId: cardId }
    return { state: base, passedCardId: null, finished: false, answer: null, forgotCardId: cardId }
  }
  return { ...afterFirstPassMove({ ...base, position: state.position + 1 }, null), answer: null, forgotCardId: cardId }
}

function questionMove(state: NewLearningState, next: NewLearningState, cardId: string, correct: boolean, hadWrong = false): Omit<SessionTransition, 'answer'> {
  if (state.replaying) {
    const [, ...rest] = state.replayQueue
    if (correct) {
      const replayQueue = hadWrong ? [...rest, cardId] : rest
      if (replayQueue.length === 0) return completeStep(next, cardId)
      return { state: { ...next, replayQueue }, passedCardId: cardId, finished: false }
    }
    return { state: { ...next, replayQueue: [...rest, cardId] }, passedCardId: null, finished: false }
  }

  const replayQueue = correct || state.replayQueue.includes(cardId) ? state.replayQueue : [...state.replayQueue, cardId]
  return afterFirstPassMove({ ...next, replayQueue, position: state.position + 1 }, correct ? cardId : null)
}

function afterFirstPassMove(state: NewLearningState, passedCardId: string | null): Omit<SessionTransition, 'answer'> {
  if (state.position < state.queue.length) return { state, passedCardId, finished: false }
  const lastPosition = state.queue.length - 1
  if (state.replayQueue.length > 0) {
    return { state: { ...state, position: lastPosition, replaying: true }, passedCardId, finished: false }
  }
  return completeStep({ ...state, position: lastPosition }, passedCardId)
}

function completeStep(state: NewLearningState, passedCardId: string | null): Omit<SessionTransition, 'answer'> {
  const following = state.steps[state.steps.indexOf(state.currentStep) + 1]
  if (following === undefined) {
    return { state: { ...state, replayQueue: [], replaying: false, pending: null }, passedCardId, finished: true }
  }
  return {
    state: { ...state, currentStep: following, position: 0, replayQueue: [], replaying: false, pending: null },
    passedCardId,
    finished: false,
  }
}

function withResult(state: NewLearningState, cardId: string, outcome: 'correct' | 'wrong'): NewLearningState {
  const stepResults = state.results[state.currentStep] ?? {}
  const results = cardId in stepResults ? state.results : { ...state.results, [state.currentStep]: { ...stepResults, [cardId]: outcome } }
  return { ...state, results, pending: null }
}

function assertStep(state: NewLearningState, allowed: readonly NewLearningStep[]): void {
  if (!allowed.includes(state.currentStep)) throw new SessionStepMismatchError(allowed.join('/'), state.currentStep)
}

function requireCurrentCard(state: NewLearningState): string {
  const cardId = currentCardOf(state)
  if (cardId === undefined) throw new RangeError('Snapshot has no current card')
  return cardId
}

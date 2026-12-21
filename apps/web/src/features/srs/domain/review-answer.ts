import { toTimestamp } from '@/shared/lib/dates'

import { SRS_LEARNED_POSITION, SRS_MAX_LEARNING_POSITION, SRS_NEW_POSITION, type SrsBoxPosition } from './box-position'

export const WRONG_ANSWER_ACTIONS = ['nothing', 'move_to_first_box', 'move_to_previous_box', 'reset_to_new'] as const
export type WrongAnswerAction = (typeof WRONG_ANSWER_ACTIONS)[number]
export const DEFAULT_WRONG_ANSWER_ACTION: WrongAnswerAction = 'move_to_first_box'

export function isWrongAnswerAction(value: string): value is WrongAnswerAction {
  return (WRONG_ANSWER_ACTIONS as readonly string[]).includes(value)
}

export type ReviewOutcome = 'correct' | 'wrong' | 'forgot'

export interface ReviewAnswerInput {
  boxPosition: SrsBoxPosition | null
  attemptCount: number
  successCount: number
  wrongAnswerAction: WrongAnswerAction
}

export interface ReviewAnswerEffect {
  boxPosition: SrsBoxPosition
  attemptCount: number
  successCount: number
  lastAnsweredAt: string
  clearGameProgress: boolean
  clearModeCheckMark: boolean
}

export function nextBoxUp(position: SrsBoxPosition): SrsBoxPosition {
  if (position === SRS_LEARNED_POSITION) return SRS_LEARNED_POSITION
  if (position === SRS_MAX_LEARNING_POSITION) return SRS_LEARNED_POSITION
  return (position + 1) as SrsBoxPosition
}

function previousBox(position: SrsBoxPosition): SrsBoxPosition {
  if (position === SRS_LEARNED_POSITION) return SRS_MAX_LEARNING_POSITION
  if (position <= 1) return position
  return (position - 1) as SrsBoxPosition
}

interface WrongEffect {
  boxPosition: SrsBoxPosition
  clearGameProgress: boolean
  clearModeCheckMark: boolean
}

function wrongAnswerEffect(position: SrsBoxPosition, action: WrongAnswerAction): WrongEffect {
  switch (action) {
    case 'nothing':
      return { boxPosition: position, clearGameProgress: false, clearModeCheckMark: false }
    case 'move_to_first_box':
      return { boxPosition: 1, clearGameProgress: false, clearModeCheckMark: true }
    case 'move_to_previous_box':
      return { boxPosition: previousBox(position), clearGameProgress: false, clearModeCheckMark: true }
    case 'reset_to_new':
      return { boxPosition: SRS_NEW_POSITION, clearGameProgress: true, clearModeCheckMark: false }
  }
}

export function applyReviewAnswer(input: ReviewAnswerInput, outcome: ReviewOutcome, now: Date): ReviewAnswerEffect {
  const position = input.boxPosition ?? SRS_NEW_POSITION
  const answered = { attemptCount: input.attemptCount + 1, lastAnsweredAt: toTimestamp(now) }

  if (outcome === 'correct') {
    return {
      ...answered,
      boxPosition: nextBoxUp(position),
      successCount: input.successCount + 1,
      clearGameProgress: false,
      clearModeCheckMark: false,
    }
  }
  if (outcome === 'forgot') {
    return { ...answered, boxPosition: SRS_NEW_POSITION, successCount: input.successCount, clearGameProgress: true, clearModeCheckMark: false }
  }
  return { ...answered, successCount: input.successCount, ...wrongAnswerEffect(position, input.wrongAnswerAction) }
}

export function applyEarlyReviewAnswer(
  input: ReviewAnswerInput & { lastAnsweredAt: string },
  outcome: ReviewOutcome,
  now: Date,
): ReviewAnswerEffect {
  const effect = applyReviewAnswer(input, outcome, now)
  if (outcome !== 'correct') return effect
  return { ...effect, boxPosition: input.boxPosition ?? SRS_NEW_POSITION, lastAnsweredAt: input.lastAnsweredAt }
}

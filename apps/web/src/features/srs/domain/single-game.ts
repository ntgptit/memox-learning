import { SRS_LEARNED_POSITION, SRS_NEW_POSITION } from './box-position'
import { cardStage, isDue, type CardSrsState } from './card-state'
import { applyReviewAnswer, type ReviewAnswerEffect, type ReviewAnswerInput, type ReviewOutcome } from './review-answer'

export const SINGLE_GAME_SELECTIONS = ['leitner', 'simple', 'blitz'] as const
export type SingleGameSelection = (typeof SINGLE_GAME_SELECTIONS)[number]
export const DEFAULT_SINGLE_GAME_SELECTION: SingleGameSelection = 'leitner'

export function isSingleGameSelection(value: unknown): value is SingleGameSelection {
  return typeof value === 'string' && (SINGLE_GAME_SELECTIONS as readonly string[]).includes(value)
}

export function singleGamePriority(selection: SingleGameSelection, state: CardSrsState, now: Date): number | null {
  const stage = cardStage(state)
  if (stage === 'excluded') return null
  if (selection === 'simple') return 0
  if (selection === 'blitz') return stage === 'learned' ? null : 0
  if (stage === 'learned') return null
  if (isDue(state, now)) return 0
  if (stage === 'learning') return 1
  return 2
}

export interface SingleGameTiming {
  isDue: boolean
  lastAnsweredAt: string
}

export function applySingleGameAnswer(
  selection: SingleGameSelection,
  input: ReviewAnswerInput,
  outcome: ReviewOutcome,
  now: Date,
  timing: SingleGameTiming,
): ReviewAnswerEffect {
  const reviewed = applyReviewAnswer(input, outcome, now)
  if (outcome === 'forgot') return { ...reviewed, clearModeCheckMark: true }
  if (selection === 'leitner') {
    const isNew = input.boxPosition === null || input.boxPosition === SRS_NEW_POSITION
    if (isNew) return { ...reviewed, clearGameProgress: false, clearModeCheckMark: false }
    if (!timing.isDue && outcome === 'correct') {
      return {
        boxPosition: input.boxPosition ?? SRS_NEW_POSITION,
        attemptCount: input.attemptCount,
        successCount: input.successCount,
        lastAnsweredAt: timing.lastAnsweredAt,
        clearGameProgress: false,
        clearModeCheckMark: false,
      }
    }
    return reviewed
  }
  if (outcome === 'correct') return { ...reviewed, boxPosition: SRS_LEARNED_POSITION, clearGameProgress: false, clearModeCheckMark: false }
  return {
    ...reviewed,
    boxPosition: selection === 'simple' ? SRS_NEW_POSITION : (input.boxPosition ?? SRS_NEW_POSITION),
    clearGameProgress: true,
    clearModeCheckMark: false,
  }
}

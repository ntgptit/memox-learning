export const SRS_NEW_POSITION = 0
export const SRS_LEARNED_POSITION = 100
export const SRS_MAX_LEARNING_POSITION = 7

export type SrsLearningPosition = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const SRS_LEARNING_POSITIONS: readonly SrsLearningPosition[] = [1, 2, 3, 4, 5, 6, 7]
export type SrsBoxPosition = typeof SRS_NEW_POSITION | SrsLearningPosition | typeof SRS_LEARNED_POSITION

export type SrsStage = 'new' | 'learning' | 'learned'

export const SRS_LATE_LEARNING_FROM: SrsLearningPosition = 5

export function isLateLearningPosition(position: SrsBoxPosition): boolean {
  return position >= SRS_LATE_LEARNING_FROM && position <= SRS_MAX_LEARNING_POSITION
}

export interface SrsBoxSummary {
  stage: SrsStage
  filledBoxes: number
  totalBoxes: number
}

export function isSrsBoxPosition(value: number): value is SrsBoxPosition {
  if (value === SRS_NEW_POSITION || value === SRS_LEARNED_POSITION) {
    return true
  }
  return Number.isInteger(value) && value >= 1 && value <= SRS_MAX_LEARNING_POSITION
}

export function summarizeSrsBox(position: SrsBoxPosition): SrsBoxSummary {
  if (position === SRS_NEW_POSITION) {
    return { stage: 'new', filledBoxes: 0, totalBoxes: SRS_MAX_LEARNING_POSITION }
  }
  if (position === SRS_LEARNED_POSITION) {
    return { stage: 'learned', filledBoxes: SRS_MAX_LEARNING_POSITION, totalBoxes: SRS_MAX_LEARNING_POSITION }
  }
  return { stage: 'learning', filledBoxes: position, totalBoxes: SRS_MAX_LEARNING_POSITION }
}

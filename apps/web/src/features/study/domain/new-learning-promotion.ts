import { SRS_NEW_POSITION, type SrsBoxPosition } from '@/features/srs'

import { NEW_LEARNING_STEPS, type NewLearningStep } from './new-learning-flow'

export function missingNewLearningSteps(
  completedGameCodes: ReadonlySet<string>,
  enabledSteps: readonly NewLearningStep[] = NEW_LEARNING_STEPS,
): NewLearningStep[] {
  return NEW_LEARNING_STEPS.filter((step) => enabledSteps.includes(step) && !completedGameCodes.has(step))
}

export function isReadyForBox1(
  currentPosition: SrsBoxPosition,
  completedGameCodes: ReadonlySet<string>,
  enabledSteps: readonly NewLearningStep[] = NEW_LEARNING_STEPS,
): boolean {
  if (enabledSteps.length === 0) return false
  return currentPosition === SRS_NEW_POSITION && missingNewLearningSteps(completedGameCodes, enabledSteps).length === 0
}

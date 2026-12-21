import type { LearningStage } from '@/shared/lib/learning-stage'

const LAST_LEARNING_BOX = 7

export function cardMasteryPercent(stage: LearningStage | null, boxPosition: number): number {
  if (stage === null || stage === 'new' || stage === 'excluded') return 0
  if (stage === 'learned') return 100
  const box = Math.min(Math.max(boxPosition, 0), LAST_LEARNING_BOX)
  return Math.min(99, Math.round((box / LAST_LEARNING_BOX) * 100))
}

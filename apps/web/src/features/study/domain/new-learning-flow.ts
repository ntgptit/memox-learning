export const NEW_LEARNING_STEPS = ['review', 'match', 'guess', 'recall', 'fill'] as const

export type NewLearningStep = (typeof NEW_LEARNING_STEPS)[number]

export function isNewLearningStep(value: string): value is NewLearningStep {
  return (NEW_LEARNING_STEPS as readonly string[]).includes(value)
}

export function stepIndex(step: NewLearningStep): number {
  return NEW_LEARNING_STEPS.indexOf(step)
}

export function nextStep(step: NewLearningStep): NewLearningStep | null {
  return NEW_LEARNING_STEPS[stepIndex(step) + 1] ?? null
}

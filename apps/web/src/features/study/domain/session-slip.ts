import type { SessionTransition } from './new-learning-session'
import type { NewLearningState } from './session-state'

export function isSlip(before: NewLearningState, transition: SessionTransition & { forgotCardId?: string }): boolean {
  if (transition.answer?.correct === false || transition.forgotCardId !== undefined) return true
  return transition.state.currentStep === before.currentStep && transition.state.replayQueue.length > before.replayQueue.length
}

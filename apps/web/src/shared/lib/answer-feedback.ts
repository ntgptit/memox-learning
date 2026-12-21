import { haptic } from './haptics'

export type AnswerResult = 'correct' | 'wrong'

export const ANSWER_ANIMATION_CLASS: Readonly<Record<AnswerResult, string>> = {
  correct: 'motion-safe:animate-pop',
  wrong: 'motion-safe:animate-shake',
}

export function answerHaptic(result: AnswerResult): void {
  haptic(result === 'correct' ? 'success' : 'error')
}

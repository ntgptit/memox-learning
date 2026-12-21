import { SRS_LEARNED_POSITION, SRS_NEW_POSITION, type SrsBoxPosition } from '@/features/srs'

export type DayCardStatus = 'learning' | 'learned' | 'repeated' | 'added'

export type AnswerKind = 'learn' | 'repeat'

export interface AnsweredCard {
  before: SrsBoxPosition | null
  after: SrsBoxPosition | null
  correct: boolean
  countsAsRepeat: boolean
}

export function dayCardStatus(card: AnsweredCard): Exclude<DayCardStatus, 'added'> {
  const wasLearned = card.before === SRS_LEARNED_POSITION
  const isLearned = card.after === SRS_LEARNED_POSITION
  if (wasLearned) return isLearned ? 'repeated' : 'learning'
  if (isLearned) return 'learned'
  const wasLearning = card.before !== null && card.before !== SRS_NEW_POSITION
  if (card.countsAsRepeat && card.correct && wasLearning) return 'repeated'
  return 'learning'
}

export function languagePair(firstLanguageId: number, secondLanguageId: number): { lower: number; higher: number } {
  return firstLanguageId <= secondLanguageId
    ? { lower: firstLanguageId, higher: secondLanguageId }
    : { lower: secondLanguageId, higher: firstLanguageId }
}

export function answerQuality(right: number, wrong: number): number {
  const total = right + wrong
  return total === 0 ? 1 : right / total
}

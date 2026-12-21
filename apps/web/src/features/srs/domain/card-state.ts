import { elapsedMs } from '@/shared/lib/dates'

import { SRS_LEARNED_POSITION, SRS_NEW_POSITION, type SrsBoxPosition } from './box-position'

export interface CardSrsState {
  isExcluded: boolean
  boxPosition: SrsBoxPosition | null
  reviewIntervalMs: number
  progressPercent: number
  lastAnsweredAt: string
}

export type CardStage = 'new' | 'learning' | 'learned' | 'excluded' | 'unboxed'

export function cardStage(state: CardSrsState): CardStage {
  if (state.isExcluded) return 'excluded'
  if (state.boxPosition === null) return 'unboxed'
  if (state.boxPosition === SRS_NEW_POSITION) return 'new'
  if (state.boxPosition === SRS_LEARNED_POSITION) return 'learned'
  return 'learning'
}

export function isDue(state: CardSrsState, now: Date): boolean {
  if (cardStage(state) !== 'learning') return false
  const elapsed = elapsedMs(state.lastAnsweredAt, now)
  return elapsed >= 0 && elapsed >= state.reviewIntervalMs
}

export function dueAt(state: CardSrsState): Date | null {
  if (cardStage(state) !== 'learning') return null
  const start = new Date(state.lastAnsweredAt).getTime()
  if (Number.isNaN(start)) throw new RangeError(`Invalid timestamp: ${state.lastAnsweredAt}`)
  return new Date(start + state.reviewIntervalMs)
}

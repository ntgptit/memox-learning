import type { DeckSummary } from '@/features/catalogue'

export type DeckStudyActionKind = 'resume' | 'review' | 'learn'

export function deckStudyAction(summary: Pick<DeckSummary, 'newCount' | 'dueCount'>, hasOpenSession: boolean): DeckStudyActionKind | null {
  if (hasOpenSession) return 'resume'
  if (summary.dueCount > 0) return 'review'
  if (summary.newCount > 0) return 'learn'
  return null
}

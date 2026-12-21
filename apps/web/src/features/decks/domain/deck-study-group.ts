import type { DeckSummary } from '@/features/catalogue'

import { deckStudyAction } from './deck-study-action'

export const DECK_STUDY_GROUPS = ['review', 'resume', 'learn', 'idle'] as const
export type DeckStudyGroup = (typeof DECK_STUDY_GROUPS)[number]

export function deckStudyGroup(summary: Pick<DeckSummary, 'newCount' | 'dueCount'>, hasOpenSession: boolean): DeckStudyGroup {
  return deckStudyAction(summary, hasOpenSession) ?? 'idle'
}

export function deckStudyRank(summary: Pick<DeckSummary, 'newCount' | 'dueCount'>, hasOpenSession: boolean): number {
  return DECK_STUDY_GROUPS.indexOf(deckStudyGroup(summary, hasOpenSession))
}

export const DECK_FILTERS = ['all', 'due', 'new', 'learned'] as const
export type DeckFilter = (typeof DECK_FILTERS)[number]

export function deckMatchesFilter(summary: Pick<DeckSummary, 'newCount' | 'dueCount' | 'learnedCount' | 'playableCount'>, filter: DeckFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'due':
      return summary.dueCount > 0
    case 'new':
      return summary.newCount > 0
    case 'learned':
      return summary.playableCount > 0 && summary.learnedCount === summary.playableCount
  }
}

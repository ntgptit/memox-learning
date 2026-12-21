import { DECK_DETAIL_TABLES, DeckRepository, visibleRootDecksOfPair } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { LearningScope } from '../domain/session-state'

export interface LearnSummary {
  newCount: number
  dueCount: number
}

export const LEARN_SUMMARY_TABLES = DECK_DETAIL_TABLES

export async function readLearnSummary(database: SqlDatabase, scope: LearningScope): Promise<LearnSummary | null> {
  if (typeof scope === 'string') return (await new DeckRepository(database).listBranchWithSummaries(scope)).find((deck) => deck.id === scope)?.summary ?? null
  const roots = visibleRootDecksOfPair(await new DeckRepository(database).listWithSummaries(), scope)
  return {
    newCount: roots.reduce((sum, deck) => sum + deck.summary.newCount, 0),
    dueCount: roots.reduce((sum, deck) => sum + deck.summary.dueCount, 0),
  }
}

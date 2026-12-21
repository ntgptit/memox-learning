import { DeckRepository } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { GuessOption } from '../domain/guess-options'
import type { LearningScope } from '../domain/session-state'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import { selectGuessExtrasOfDecks } from './statements'

const MAX_EXTRAS = 60

export async function readGuessExtras(database: SqlDatabase, scope: LearningScope): Promise<GuessOption[]> {
  const decks = new DeckRepository(database)
  const deckIds = await decks.subtreeIdsOf(typeof scope === 'string' ? [scope] : await decks.visibleRootIdsOfPair(scope))
  if (deckIds.length === 0) return []
  const rows = await database.getAll<{ card_id: string; text: string }>(selectGuessExtrasOfDecks.sql, [jsonIds(deckIds), MAX_EXTRAS])
  return rows.map((row) => ({ cardId: row.card_id, text: row.text }))
}

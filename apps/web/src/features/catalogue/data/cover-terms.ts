import { jsonIds, queryAll, type SqlReader } from '@/infrastructure/powersync/sql-statement'

import { selectCoverTerms } from './deck-statements'

export const COVER_TERM_TABLES = ['decks', 'cards', 'card_sides'] as const

export async function readCoverTerms(database: SqlReader, deckIds: readonly string[]): Promise<ReadonlyMap<string, readonly string[]>> {
  if (deckIds.length === 0) return new Map()
  const rows = await queryAll(database, selectCoverTerms, [jsonIds(deckIds)])
  const terms = new Map<string, string[]>()
  for (const row of rows) terms.set(row.root_id, [...(terms.get(row.root_id) ?? []), row.text])
  return terms
}

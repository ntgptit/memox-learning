import type { SqlDatabase } from '@/shared/lib/sql-database'

import { withSides, type CardRow, type CardWithSides } from './card-rows'
import { countBranchCards, selectBranchCardIds, selectBranchCardRows } from './card-statements'

export async function listBranchCards(database: SqlDatabase, deckId: string, limit?: number): Promise<CardWithSides[]> {
  const rows = await database.getAll<CardRow>(selectBranchCardRows.sql, [deckId, limit ?? -1])
  return withSides(database, rows)
}

export async function countBranchCardTotal(database: SqlDatabase, deckId: string): Promise<number> {
  const row = await database.getOptional<{ total: number }>(countBranchCards.sql, [deckId])
  return Number(row?.total ?? 0)
}

export async function listBranchCardIds(database: SqlDatabase, deckId: string): Promise<string[]> {
  const rows = await database.getAll<{ id: string }>(selectBranchCardIds.sql, [deckId])
  return rows.map((row) => row.id)
}

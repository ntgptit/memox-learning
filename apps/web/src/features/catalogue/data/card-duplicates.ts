import type { SqlExecutor } from '@/shared/lib/sql-database'

import { duplicateKey, type CardDraft, type CardSideName } from '../domain/card-draft'
import { subtreeIds } from '../domain/deck-tree'
import { selectSideTextsInDecks, selectSideTextsInLanguagePair } from './card-statements'
import { selectDeckLanguages, selectDeckParents } from './deck-statements'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export interface DuplicateMatch {
  side: CardSideName
  cardId: string
  text: string
}

interface DuplicateCandidate {
  card_id: string
  side: CardSideName
  text: string
}

export async function findDuplicateCards(database: SqlExecutor, draft: CardDraft, excludeCardId?: string, options: { allDecks?: boolean } = {}): Promise<DuplicateMatch[]> {
  const wanted: Record<CardSideName, string> = { first: duplicateKey(draft.first.text), second: duplicateKey(draft.second.text) }
  const candidates = options.allDecks === true ? await candidatesInLanguagePair(database, draft.deckId) : await candidatesInDeckTree(database, draft.deckId)
  return candidates
    .filter((row) => row.card_id !== excludeCardId && wanted[row.side] !== '' && duplicateKey(row.text) === wanted[row.side])
    .map((row) => ({ side: row.side, cardId: row.card_id, text: row.text }))
}

async function candidatesInDeckTree(database: SqlExecutor, deckId: string): Promise<DuplicateCandidate[]> {
  const decks = await database.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
  const scope = subtreeIds(rootOf(deckId, decks), decks)
  if (scope.length === 0) return []
  return database.getAll<DuplicateCandidate>(selectSideTextsInDecks.sql, [jsonIds(scope)])
}

async function candidatesInLanguagePair(database: SqlExecutor, deckId: string): Promise<DuplicateCandidate[]> {
  const deck = await database.getOptional<{ first_language_id: number; second_language_id: number }>(
    selectDeckLanguages.sql,
    [deckId],
  )
  if (deck === null) return []
  const bySide = await Promise.all(
    (['first', 'second'] as const).map(async (side) => {
      const rows = await database.getAll<{ card_id: string; text: string }>(selectSideTextsInLanguagePair.sql, [
        Number(deck.first_language_id),
        Number(deck.second_language_id),
        side,
      ])
      return rows.map((row) => ({ ...row, side }))
    }),
  )
  return bySide.flat()
}

function rootOf(deckId: string, decks: readonly { id: string; parentId: string | null }[]): string {
  const parentOf = new Map(decks.map((deck) => [deck.id, deck.parentId]))
  const seen = new Set<string>()
  let current = deckId
  while (!seen.has(current)) {
    seen.add(current)
    const parent = parentOf.get(current)
    if (parent === undefined || parent === null || !parentOf.has(parent)) return current
    current = parent
  }
  return current
}

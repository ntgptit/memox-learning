import { selectLanguages, selectRootDeckLanguagePairs, type LanguageRow } from '@/features/languages'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { DeckRepository, type Deck, type DeckWithSummary } from './deck-repository'
import { selectDeckIdsWithCards } from './card-statements'

export interface DeckListData {
  decks: DeckWithSummary[]
  languages: LanguageRow[]
  pairs: { firstLanguageId: number; secondLanguageId: number }[]
  deckIdsWithCards: string[]
}

export const DECK_LIST_TABLES = ['decks', 'cards', 'card_progress', 'srs_boxes', 'card_completed_games', 'languages'] as const

export async function readDeckList(database: SqlDatabase): Promise<DeckListData> {
  const [decks, languages, pairs, withCards] = await Promise.all([
    new DeckRepository(database).listWithSummaries(),
    database.getAll<LanguageRow>(selectLanguages.sql),
    database.getAll<{ first_language_id: number; second_language_id: number }>(selectRootDeckLanguagePairs.sql),
    database.getAll<{ deck_id: string }>(selectDeckIdsWithCards.sql),
  ])
  return {
    decks,
    languages,
    pairs: pairs.map((pair) => ({ firstLanguageId: Number(pair.first_language_id), secondLanguageId: Number(pair.second_language_id) })),
    deckIdsWithCards: withCards.map((row) => row.deck_id),
  }
}

export interface DeckLevelData extends DeckListData {
  parentId: string | null
}

export async function readDeckLevel(database: SqlDatabase, parentId: string | null): Promise<DeckLevelData> {
  const [level, languages, pairs] = await Promise.all([
    new DeckRepository(database).listLevelWithSummaries(parentId),
    database.getAll<LanguageRow>(selectLanguages.sql),
    parentId === null ? database.getAll<{ first_language_id: number; second_language_id: number }>(selectRootDeckLanguagePairs.sql) : Promise.resolve([]),
  ])
  return {
    parentId,
    decks: level.decks,
    languages,
    pairs: pairs.map((pair) => ({ firstLanguageId: Number(pair.first_language_id), secondLanguageId: Number(pair.second_language_id) })),
    deckIdsWithCards: level.deckIdsWithCards,
  }
}

export interface DeckTargetData {
  decks: Deck[]
  deckIdsWithCards: string[]
}

export async function readDeckTargets(database: SqlDatabase): Promise<DeckTargetData> {
  const [decks, withCards] = await Promise.all([new DeckRepository(database).list(), database.getAll<{ deck_id: string }>(selectDeckIdsWithCards.sql)])
  return { decks, deckIdsWithCards: withCards.map((row) => row.deck_id) }
}

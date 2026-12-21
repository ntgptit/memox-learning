import { CardRepository, type CardWithSides } from '@/features/catalogue/data/card-repository'
import { selectLanguages, type LanguageRow } from '@/features/languages'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { childrenByParent, deckCopyTargets, isInParentCycle } from '../domain/deck-tree'
import { DeckRepository, type Deck, type DeckWithSummary } from './deck-repository'
import { listBranchCards, countBranchCardTotal } from './card-branch'
import { selectDeckIdsWithCards } from './card-statements'

export interface DeckDetailData {
  deck: DeckWithSummary | null
  ancestors: Deck[]
  inParentCycle: boolean
  children: DeckWithSummary[]
  languages: LanguageRow[]
  moveTargets: Deck[]
  copyTargets: Deck[]
  decks: DeckWithSummary[]
  deckIdsWithCards: string[]
  deckIdsWithSubDecks: string[]
  allDecks: Deck[]
}

export const DECK_DETAIL_TABLES = ['decks', 'cards', 'card_sides', 'card_progress', 'srs_boxes', 'card_completed_games', 'languages'] as const

export interface DeckCardsData {
  cards: CardWithSides[]
  total: number
  readAt: Date
}

export const DECK_CARDS_TABLES = ['cards', 'card_sides', 'card_progress', 'srs_boxes'] as const

export async function readDeckCards(database: SqlDatabase, deckId: string, limit: number | null, branch = false): Promise<DeckCardsData> {
  const repository = new CardRepository(database)
  const [cards, total] = await Promise.all(
    branch ? [listBranchCards(database, deckId, limit ?? undefined), countBranchCardTotal(database, deckId)] : [repository.listByDeck(deckId, limit ?? undefined), repository.countByDeck(deckId)],
  )
  return { cards, total, readAt: new Date() }
}

export async function readDeckDetail(database: SqlDatabase, deckId: string): Promise<DeckDetailData> {
  const repository = new DeckRepository(database)
  const [branch, allDecks, ancestors, languages, withCards] = await Promise.all([
    repository.listBranchWithSummaries(deckId),
    repository.list(),
    repository.ancestors(deckId),
    database.getAll<LanguageRow>(selectLanguages.sql),
    database.getAll<{ deck_id: string }>(selectDeckIdsWithCards.sql),
  ])
  const deck = branch.find((candidate) => candidate.id === deckId) ?? null
  const parentIds = new Set(allDecks.flatMap((other) => (other.parentId === null ? [] : [other.parentId])))
  const deckIdsWithCards = new Set(withCards.map((row) => row.deck_id))
  const samePair =
    deck === null ? [] : allDecks.filter((other) => other.id !== deck.id && other.firstLanguageId === deck.firstLanguageId && other.secondLanguageId === deck.secondLanguageId)
  const moveTargets = samePair.filter((other) => !parentIds.has(other.id))
  const refs = allDecks.map((other) => ({ id: other.id, parentId: other.parentId }))
  const copyTargets = deck === null ? [] : deckCopyTargets(deck, allDecks, deckIdsWithCards)
  const inParentCycle = deck !== null && isInParentCycle(deck.id, refs)
  return {
    deck,
    ancestors,
    inParentCycle,
    children: childrenByParent(branch).get(deckId) ?? [],
    decks: branch,
    languages,
    moveTargets,
    copyTargets,
    deckIdsWithCards: [...deckIdsWithCards],
    deckIdsWithSubDecks: [...parentIds],
    allDecks,
  }
}

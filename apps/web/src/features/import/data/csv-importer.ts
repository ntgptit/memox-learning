import { CardRepository, DeckRepository, type Deck, type DeckDraft } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { ImportedCard } from '../domain/csv-import-plan'

export interface CsvImport {
  deck: DeckDraft
  cards: readonly ImportedCard[]
}

export interface CsvImportResult {
  deck: Deck
  created: number
}

export async function importCsvDeck(database: SqlDatabase, ownerId: string, plan: CsvImport): Promise<CsvImportResult> {
  const decks = new DeckRepository(database)
  const cards = new CardRepository(database)
  return database.writeTransaction(async (transaction) => {
    const deck = await decks.createIn(transaction, ownerId, plan.deck)
    const created = await cards.createManyIn(
      transaction,
      ownerId,
      plan.cards.map((card) => ({ deckId: deck.id, first: { text: card.first.text }, second: { text: card.second.text } })),
    )
    return { deck, created }
  })
}

import { DeckRepository, type Deck } from '@/features/catalogue/data/deck-repository'
import { selectLanguageGenders, selectLanguages, selectPartsOfSpeech, type CatalogueNamedRow, type LanguageRow } from '@/features/languages'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { CardRepository, type CardWithSides } from './card-repository'

export interface CardEditorData {
  deck: Deck | null
  card: CardWithSides | null
  firstLanguage: LanguageRow | null
  secondLanguage: LanguageRow | null
  firstGenders: CatalogueNamedRow[]
  secondGenders: CatalogueNamedRow[]
  partsOfSpeech: CatalogueNamedRow[]
  moveTargets: Deck[]
}

export const CARD_EDITOR_TABLES = ['decks', 'languages', 'genders', 'language_genders', 'parts_of_speech', 'card_progress'] as const

export async function readCardEditor(database: SqlDatabase, deckId: string, cardId: string | null): Promise<CardEditorData> {
  const [deck, card, languages, partsOfSpeech, decks] = await Promise.all([
    new DeckRepository(database).getById(deckId),
    cardId === null ? Promise.resolve(null) : new CardRepository(database).getById(cardId),
    database.getAll<LanguageRow>(selectLanguages.sql),
    database.getAll<CatalogueNamedRow>(selectPartsOfSpeech.sql),
    new DeckRepository(database).list(),
  ])
  if (deck === null) return { deck, card, firstLanguage: null, secondLanguage: null, firstGenders: [], secondGenders: [], partsOfSpeech, moveTargets: [] }
  const find = (id: number) => languages.find((language) => Number(language.id) === id) ?? null
  const carried = (genderIds: readonly number[] | undefined) => jsonIds((genderIds ?? []).map(String))
  const [firstGenders, secondGenders] = await Promise.all([
    database.getAll<CatalogueNamedRow>(selectLanguageGenders.sql, [deck.firstLanguageId, carried(card?.first.genderIds)]),
    database.getAll<CatalogueNamedRow>(selectLanguageGenders.sql, [deck.secondLanguageId, carried(card?.second.genderIds)]),
  ])
  return {
    deck,
    card,
    firstLanguage: find(deck.firstLanguageId),
    secondLanguage: find(deck.secondLanguageId),
    firstGenders: firstGenders ?? [],
    secondGenders: secondGenders ?? [],
    partsOfSpeech,
    moveTargets: decks.filter(
      (other) => other.id !== deck.id && other.firstLanguageId === deck.firstLanguageId && other.secondLanguageId === deck.secondLanguageId,
    ),
  }
}

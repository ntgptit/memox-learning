import { CardRepository, DECK_NAME_MAX_LENGTH, DeckRepository, deckDisplayName, type Deck } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

export const EBOOK_VOCAB_DECK_TABLES = ['decks', 'cards', 'card_sides'] as const

export interface PersonalVocabDeck {
  id: string
  name: string
}

export interface EbookVocabPair {
  firstLanguageId: number
  secondLanguageId: number
}

export interface SaveEbookVocabInput {
  ownerId: string
  deckId: string | null
  defaultDeckName: string
  pair: EbookVocabPair
  term: string
  romanization?: string
  meaning?: string
}

function leafDecksOf(decks: readonly Deck[], pair: EbookVocabPair): Deck[] {
  const parents = new Set(decks.map((deck) => deck.parentId).filter((id): id is string => id !== null))
  return decks.filter(
    (deck) =>
      deck.firstLanguageId === pair.firstLanguageId &&
      deck.secondLanguageId === pair.secondLanguageId &&
      !parents.has(deck.id) &&
      !deck.isHidden,
  )
}

function normalizedDeckName(name: string): string {
  return [...name].slice(0, DECK_NAME_MAX_LENGTH).join('').trim()
}

export async function readPersonalVocabDecks(
  database: SqlDatabase,
  pair: EbookVocabPair,
): Promise<PersonalVocabDeck[]> {
  const decks = leafDecksOf(await new DeckRepository(database).list(), pair)
  return decks
    .map((deck) => ({ id: deck.id, name: deckDisplayName(deck) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function saveEbookVocabToDeck(
  database: SqlDatabase,
  input: SaveEbookVocabInput,
): Promise<{ deckId: string; duplicate: boolean }> {
  const decks = new DeckRepository(database)
  const cards = new CardRepository(database)
  const defaultName = normalizedDeckName(input.defaultDeckName)
  const matchedDefault =
    input.deckId === null
      ? leafDecksOf(await decks.list(), input.pair).find((deck) => deck.parentId === null && deck.firstName === defaultName)
      : undefined
  const targetDeckId = input.deckId ?? matchedDefault?.id ?? null
  const existingCards = targetDeckId === null ? [] : await cards.listByDeck(targetDeckId)
  const normalizedTerm = input.term.trim().toLowerCase()
  const alreadySaved = existingCards.some((card) => card.first.text.trim().toLowerCase() === normalizedTerm)
  if (alreadySaved && targetDeckId !== null) {
    return { deckId: targetDeckId, duplicate: true }
  }

  const deckId = await database.writeTransaction(async (transaction) => {
    const id =
      targetDeckId ??
      (
        await decks.createIn(transaction, input.ownerId, {
          firstName: defaultName,
          secondName: '',
          firstLanguageId: input.pair.firstLanguageId,
          secondLanguageId: input.pair.secondLanguageId,
          parentId: null,
        })
      ).id
    await cards.createManyIn(transaction, input.ownerId, [
      {
        deckId: id,
        first: {
          text: input.term.trim(),
          transcription: input.romanization?.trim() ?? '',
          example: '',
        },
        second: {
          text: (input.meaning?.trim() || input.term.trim()),
        },
      },
    ])
    return id
  })

  return { deckId, duplicate: false }
}

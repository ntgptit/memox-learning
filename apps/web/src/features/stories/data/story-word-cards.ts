import { CardRepository, DECK_NAME_MAX_LENGTH, DeckRepository, deckDisplayName, type Deck } from '@/features/catalogue'
import { queryAll } from '@/infrastructure/powersync/sql-statement'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import { paragraphText } from '../domain/story-blocks'
import { splitDuplicates, storyWordsOf, wordKey, type StoryWord, type WordPair } from '../domain/story-words'
import { selectStoryTerms } from './statements'

type Reader = Pick<SqlExecutor, 'getAll' | 'getOptional'>

export const STORY_WORD_TABLES = ['story_glossary_terms', 'story_paragraphs', 'story_chapters'] as const

export const WORD_DECK_TABLES = ['decks'] as const

export const SAVED_WORD_TABLES = ['decks', 'cards', 'card_sides'] as const

export interface WordDeck {
  id: string
  name: string
}

export interface AddedWords {
  deckId: string
  added: number
  duplicates: string[]
}

export async function readStoryWords(database: Reader, storyId: string, languageId: number | null): Promise<StoryWord[]> {
  const rows = await queryAll(database, selectStoryTerms, [storyId, languageId])
  return storyWordsOf(rows.map((row) => ({ ...row, text: paragraphText(row.body) ?? '' })))
}

function cardDecksOf(decks: readonly Deck[], pair: WordPair): Deck[] {
  const parents = new Set(decks.map((deck) => deck.parentId).filter((id): id is string => id !== null))
  return decks.filter((deck) => deck.firstLanguageId === pair.firstLanguageId && deck.secondLanguageId === pair.secondLanguageId && !parents.has(deck.id))
}

function ownDeckName(defaultDeckName: string): string {
  return [...defaultDeckName].slice(0, DECK_NAME_MAX_LENGTH).join('').trim()
}

async function ownDeckOf(decks: DeckRepository, pair: WordPair, defaultDeckName: string): Promise<Deck | undefined> {
  const name = ownDeckName(defaultDeckName)
  return cardDecksOf(await decks.list(), pair).find((deck) => deck.parentId === null && deck.firstName === name)
}

export async function readSavedWordKeys(database: SqlDatabase, pair: WordPair, defaultDeckName: string): Promise<ReadonlySet<string>> {
  const own = await ownDeckOf(new DeckRepository(database), pair, defaultDeckName)
  if (own === undefined) return new Set()
  const cards = await new CardRepository(database).listByDeck(own.id)
  return new Set(cards.map((card) => wordKey(card.first.text)))
}

export async function readWordDecks(database: SqlDatabase, pair: WordPair): Promise<WordDeck[]> {
  const decks = cardDecksOf(await new DeckRepository(database).list(), pair).filter((deck) => !deck.isHidden)
  return decks.map((deck) => ({ id: deck.id, name: deckDisplayName(deck) })).sort((a, b) => a.name.localeCompare(b.name))
}

export interface AddWordsRequest {
  ownerId: string
  words: readonly StoryWord[]
  pair: WordPair
  deckId: string | null
  defaultDeckName: string
}

export async function addStoryWords(database: SqlDatabase, request: AddWordsRequest): Promise<AddedWords> {
  const decks = new DeckRepository(database)
  const cards = new CardRepository(database)
  const own = request.deckId === null ? await ownDeckOf(decks, request.pair, request.defaultDeckName) : undefined
  const targetId = request.deckId ?? own?.id ?? null
  const existing = targetId === null ? [] : (await cards.listByDeck(targetId)).map((card) => card.first.text)
  const { fresh, duplicates } = splitDuplicates(request.words, existing)
  if (fresh.length === 0 && targetId !== null) return { deckId: targetId, added: 0, duplicates }

  const deckId = await database.writeTransaction(async (transaction) => {
    const id =
      targetId ??
      (await decks.createIn(transaction, request.ownerId, { firstName: ownDeckName(request.defaultDeckName), secondName: '', ...request.pair, parentId: null })).id
    await cards.createManyIn(
      transaction,
      request.ownerId,
      fresh.map((word) => ({
        deckId: id,
        first: { text: word.front, transcription: word.transcription, example: word.sentence },
        second: { text: word.meaning },
      })),
    )
    return id
  })
  return { deckId, added: fresh.length, duplicates }
}

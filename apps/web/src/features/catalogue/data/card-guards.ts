import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { CardSideName, NormalizedCardDraft } from '../domain/card-draft'
import { DeckHasSubDecksError, DeckLanguageMismatchError, GenderNotAllowedError } from './card-errors'
import { DeckNotFoundError } from './deck-repository'
import { selectDeckLanguages, selectFirstChildDeck } from './deck-statements'
import { selectCardSideContent, selectCardSideGenderIds, selectLanguageGender } from './card-statements'

export async function assertSameLanguagePair(transaction: SqlExecutor, cardId: string, fromDeckId: string, toDeckId: string): Promise<void> {
  const languagesOf = (deckId: string) =>
    transaction.getOptional<{ first_language_id: number; second_language_id: number }>(
      selectDeckLanguages.sql,
      [deckId],
    )
  const [target, source] = await Promise.all([languagesOf(toDeckId), languagesOf(fromDeckId)])
  if (target === null) throw new DeckNotFoundError(toDeckId)
  const samePair =
    source !== null && Number(source.first_language_id) === Number(target.first_language_id) && Number(source.second_language_id) === Number(target.second_language_id)
  if (!samePair) throw new DeckLanguageMismatchError(cardId, toDeckId)
}

export async function assertHoldsNoSubDecks(transaction: SqlExecutor, deckId: string): Promise<void> {
  const child = await transaction.getOptional<{ id: string }>(selectFirstChildDeck.sql, [deckId])
  if (child !== null) throw new DeckHasSubDecksError(deckId)
}

export type CarriedGenders = Record<CardSideName, ReadonlySet<number>>

const NOTHING_CARRIED: CarriedGenders = { first: new Set(), second: new Set() }

export async function readCarriedGenders(transaction: SqlExecutor, cardId: string): Promise<CarriedGenders> {
  const carriedOn = async (side: CardSideName): Promise<ReadonlySet<number>> => {
    const row = await transaction.getOptional<{ id: string }>(selectCardSideContent.sql, [cardId, side])
    if (row === null) return new Set()
    const genders = await transaction.getAll<{ gender_id: number }>(selectCardSideGenderIds.sql, [row.id])
    return new Set(genders.map((gender) => Number(gender.gender_id)))
  }
  const [first, second] = [await carriedOn('first'), await carriedOn('second')]
  return { first, second }
}

export async function assertDeckAndGenders(transaction: SqlExecutor, draft: NormalizedCardDraft, carried: CarriedGenders = NOTHING_CARRIED): Promise<void> {
  const deck = await transaction.getOptional<{ first_language_id: number; second_language_id: number }>(
    selectDeckLanguages.sql,
    [draft.deckId],
  )
  if (deck === null) throw new DeckNotFoundError(draft.deckId)
  const languageOf: Record<CardSideName, number> = { first: deck.first_language_id, second: deck.second_language_id }
  for (const side of ['first', 'second'] as const) {
    for (const genderId of draft[side].genderIds) {
      if (carried[side].has(genderId)) continue
      const allowed = await transaction.getOptional<{ gender_id: number }>(
        selectLanguageGender.sql,
        [languageOf[side], genderId],
      )
      if (allowed === null) throw new GenderNotAllowedError(side, genderId)
    }
  }
}

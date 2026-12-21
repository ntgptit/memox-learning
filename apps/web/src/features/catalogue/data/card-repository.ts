import { newId } from '@/shared/lib/ids'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import { compareRanks, rankCard, type CardRank } from '../domain/card-search'
import { normalizeCardDraft, type CardDraft, type CardSideName, type NormalizedCardDraft, type NormalizedCardSide } from '../domain/card-draft'
import { copyCardsIn } from './card-copy'
import { findDuplicateCards, type DuplicateMatch } from './card-duplicates'
import { CardNotFoundError, InvalidCardError } from './card-errors'
import { assertDeckAndGenders, assertHoldsNoSubDecks, assertSameLanguagePair, readCarriedGenders } from './card-guards'
import { withSides, type CardRow, type CardWithSides } from './card-rows'
import { countDeckCards, deleteCard, deleteCardProgress, deleteCardSideGender, deleteCheckMarksOfCard, deleteCompletedGamesOfCard, deleteSideGendersOfCard, deleteSidesOfCard, insertCard, insertCardSide, insertCardSideGender, insertNewCardProgress, selectCardDeck, selectCardId, selectCardOwnerAndDeck, selectCardRow, selectCardRowsByIds, selectCardSideContent, selectCardSideGenders, selectDeckCardIds, selectDeckCardRows, selectNewCardBox, selectSideSearchTexts, updateCardDeck, updateCardDeckAndPartOfSpeech, updateCardSideContent } from './card-statements'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export {
  CardNotFoundError,
  CopyToSameDeckError,
  DeckHasSubDecksError,
  DeckLanguageMismatchError,
  GenderNotAllowedError,
  InvalidCardError,
} from './card-errors'
export type { DuplicateMatch } from './card-duplicates'
export type { CardSide, CardWithSides } from './card-rows'

const CARD_CHILD_DELETES = [deleteSideGendersOfCard, deleteSidesOfCard, deleteCompletedGamesOfCard, deleteCheckMarksOfCard, deleteCardProgress] as const

export class CardRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date
  private readonly createId: () => string

  constructor(database: SqlDatabase, clock: () => Date = () => new Date(), createId: () => string = newId) {
    this.database = database
    this.clock = clock
    this.createId = createId
  }

  async listByDeck(deckId: string, limit?: number): Promise<CardWithSides[]> {
    const cards = await this.database.getAll<CardRow>(
      selectDeckCardRows.sql,
      [deckId, limit ?? -1],
    )
    return withSides(this.database, cards)
  }

  async countByDeck(deckId: string): Promise<number> {
    const row = await this.database.getOptional<{ total: number }>(countDeckCards.sql, [deckId])
    return Number(row?.total ?? 0)
  }

  async idsByDeck(deckId: string): Promise<string[]> {
    const rows = await this.database.getAll<{ id: string }>(selectDeckCardIds.sql, [deckId])
    return rows.map((row) => row.id)
  }

  async getById(cardId: string): Promise<CardWithSides | null> {
    const cards = await this.database.getAll<CardRow>(
      selectCardRow.sql,
      [cardId],
    )
    const [card] = await withSides(this.database, cards)
    return card ?? null
  }

  async create(ownerId: string, draft: CardDraft): Promise<CardWithSides> {
    const normalized = this.validate(draft)
    const cardId = this.createId()
    await this.database.writeTransaction(async (transaction) => {
      await assertDeckAndGenders(transaction, normalized)
      await assertHoldsNoSubDecks(transaction, normalized.deckId)
      await this.insertCard(transaction, ownerId, cardId, normalized, this.clock().toISOString(), await this.newCardBoxId(transaction))
    })
    const created = await this.getById(cardId)
    if (created === null) throw new CardNotFoundError(cardId)
    return created
  }

  async createManyIn(transaction: SqlExecutor, ownerId: string, drafts: readonly CardDraft[]): Promise<number> {
    if (drafts.length === 0) return 0
    const normalized = drafts.map((draft) => this.validate(draft))
    const boxId = await this.newCardBoxId(transaction)
    const start = this.clock().getTime()
    for (const [index, draft] of normalized.entries()) {
      await assertDeckAndGenders(transaction, draft)
      await assertHoldsNoSubDecks(transaction, draft.deckId)
      await this.insertCard(transaction, ownerId, this.createId(), draft, new Date(start + index).toISOString(), boxId)
    }
    return normalized.length
  }

  private async newCardBoxId(transaction: SqlExecutor): Promise<string | null> {
    const box = await transaction.getOptional<{ id: string }>(selectNewCardBox.sql)
    return box?.id ?? null
  }

  private async insertCard(
    transaction: SqlExecutor,
    ownerId: string,
    cardId: string,
    draft: NormalizedCardDraft,
    now: string,
    boxId: string | null,
  ): Promise<void> {
    await transaction.execute(
      insertCard.sql,
      [cardId, ownerId, draft.deckId, draft.partOfSpeechId, now, now],
    )
    await this.insertSide(transaction, ownerId, cardId, 'first', draft.first, now)
    await this.insertSide(transaction, ownerId, cardId, 'second', draft.second, now)
    await transaction.execute(
      insertNewCardProgress.sql,
      [cardId, ownerId, boxId, now, now, now],
    )
  }

  async update(cardId: string, draft: CardDraft): Promise<void> {
    const normalized = this.validate(draft)
    await this.database.writeTransaction(async (transaction) => {
      const card = await transaction.getOptional<{ owner_id: string; deck_id: string; part_of_speech_id: number | null }>(
        selectCardOwnerAndDeck.sql,
        [cardId],
      )
      if (card === null) throw new CardNotFoundError(cardId)
      if (card.deck_id !== normalized.deckId) {
        await assertSameLanguagePair(transaction, cardId, card.deck_id, normalized.deckId)
        await assertHoldsNoSubDecks(transaction, normalized.deckId)
      }
      await assertDeckAndGenders(transaction, normalized, await readCarriedGenders(transaction, cardId))
      const now = this.clock().toISOString()
      const storedPartOfSpeech = card.part_of_speech_id === null ? null : Number(card.part_of_speech_id)
      if (card.deck_id !== normalized.deckId || storedPartOfSpeech !== normalized.partOfSpeechId) {
        await transaction.execute(updateCardDeckAndPartOfSpeech.sql, [
          normalized.deckId,
          normalized.partOfSpeechId,
          now,
          cardId,
        ])
      }
      for (const side of ['first', 'second'] as const) {
        const value = normalized[side]
        const existing = await transaction.getOptional<{ id: string; text: string; transcription: string | null; example: string | null; note: string | null }>(
          selectCardSideContent.sql,
          [cardId, side],
        )
        if (existing === null) {
          await this.insertSide(transaction, card.owner_id, cardId, side, value, now)
          continue
        }
        const unchanged =
          existing.text === value.text &&
          (existing.transcription ?? null) === value.transcription &&
          (existing.example ?? null) === value.example &&
          (existing.note ?? null) === value.note
        if (!unchanged) {
          await transaction.execute(updateCardSideContent.sql, [
            value.text,
            value.transcription,
            value.example,
            value.note,
            now,
            existing.id,
          ])
        }
        await this.replaceGenders(transaction, card.owner_id, existing.id, value.genderIds, now)
      }
    })
  }

  async moveToDeck(cardId: string, targetDeckId: string): Promise<void> {
    await this.moveManyToDeck([cardId], targetDeckId)
  }

  async moveManyToDeck(cardIds: readonly string[], targetDeckId: string): Promise<void> {
    await this.database.writeTransaction(async (transaction) => {
      for (const cardId of cardIds) {
        const card = await transaction.getOptional<{ deck_id: string }>(selectCardDeck.sql, [cardId])
        if (card === null) throw new CardNotFoundError(cardId)
        if (card.deck_id === targetDeckId) continue
        await assertSameLanguagePair(transaction, cardId, card.deck_id, targetDeckId)
        await assertHoldsNoSubDecks(transaction, targetDeckId)
        await transaction.execute(updateCardDeck.sql, [targetDeckId, this.clock().toISOString(), cardId])
      }
    })
  }

  async copyManyToDeck(cardIds: readonly string[], targetDeckId: string): Promise<number> {
    const start = this.clock().getTime()
    await this.database.writeTransaction((transaction) => this.copyManyToDeckIn(transaction, cardIds, targetDeckId, start))
    return cardIds.length
  }

  async copyManyToDeckIn(transaction: SqlExecutor, cardIds: readonly string[], targetDeckId: string, startMs: number): Promise<void> {
    await copyCardsIn(transaction, cardIds, targetDeckId, startMs, this.createId, (...args) => this.insertSide(...args))
  }

  async delete(cardId: string): Promise<void> {
    await this.deleteMany([cardId])
  }

  async deleteMany(cardIds: readonly string[]): Promise<void> {
    await this.database.writeTransaction(async (transaction) => {
      for (const cardId of cardIds) {
        const row = await transaction.getOptional<{ id: string }>(selectCardId.sql, [cardId])
        if (row === null) throw new CardNotFoundError(cardId)
        for (const statement of CARD_CHILD_DELETES) await transaction.execute(statement.sql, [cardId])
        await transaction.execute(deleteCard.sql, [cardId])
      }
    })
  }


  findDuplicates(draft: CardDraft, excludeCardId?: string, options: { allDecks?: boolean } = {}): Promise<DuplicateMatch[]> {
    return findDuplicateCards(this.database, draft, excludeCardId, options)
  }

  async search(query: string, options: { deckIds?: readonly string[]; limit?: number } = {}): Promise<CardWithSides[]> {
    if (query.trim() === '') return []
    const rows = await this.database.getAll<{ card_id: string; side: string; text: string; transcription: string | null; example: string | null; note: string | null; created_at: string }>(
      selectSideSearchTexts.sql,
      [options.deckIds === undefined ? null : jsonIds(options.deckIds)],
    )
    const sidesByCard = new Map<string, typeof rows>()
    for (const row of rows) sidesByCard.set(row.card_id, [...(sidesByCard.get(row.card_id) ?? []), row])
    const limit = options.limit ?? 100
    const ranked: { cardId: string; rank: CardRank; order: number }[] = []
    let order = 0
    for (const [cardId, sides] of sidesByCard) {
      const empty = { text: '', transcription: null, example: null, note: null }
      const front = sides.find((side) => side.side === 'first') ?? sides[0] ?? empty
      const back = sides.find((side) => side !== front) ?? empty
      const rank = rankCard([front, back], query)
      if (rank !== null) ranked.push({ cardId, rank, order })
      order += 1
    }
    ranked.sort((a, b) => compareRanks(b.rank, a.rank) || a.order - b.order)
    const ids = ranked.slice(0, limit).map((entry) => entry.cardId)
    if (ids.length === 0) return []
    const cards = await withSides(this.database, await this.database.getAll<CardRow>(selectCardRowsByIds.sql, [jsonIds(ids)]))
    const place = new Map(ids.map((id, index) => [id, index]))
    return cards.sort((a, b) => (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0))
  }

  private validate(draft: CardDraft): NormalizedCardDraft {
    const result = normalizeCardDraft(draft)
    if (!result.ok) throw new InvalidCardError(result.error)
    return result.value
  }


  private async insertSide(
    transaction: SqlExecutor,
    ownerId: string,
    cardId: string,
    side: CardSideName,
    value: NormalizedCardSide,
    now: string,
  ): Promise<void> {
    const sideId = this.createId()
    await transaction.execute(
      insertCardSide.sql,
      [sideId, ownerId, cardId, side, value.text, value.transcription, value.example, value.note, now, now],
    )
    await this.replaceGenders(transaction, ownerId, sideId, value.genderIds, now)
  }

  private async replaceGenders(transaction: SqlExecutor, ownerId: string, sideId: string, genderIds: readonly number[], now: string) {
    const current = await transaction.getAll<{ id: string; gender_id: number }>(selectCardSideGenders.sql, [sideId])
    const wanted = new Set(genderIds)
    for (const row of current) {
      if (!wanted.has(Number(row.gender_id))) await transaction.execute(deleteCardSideGender.sql, [row.id])
    }
    const existing = new Set(current.map((row) => Number(row.gender_id)))
    for (const genderId of wanted) {
      if (existing.has(genderId)) continue
      await transaction.execute(
        insertCardSideGender.sql,
        [this.createId(), ownerId, sideId, genderId, now, now],
      )
    }
  }
}

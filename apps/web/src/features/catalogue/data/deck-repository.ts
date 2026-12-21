import { newId } from '@/shared/lib/ids'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import { toCardState, toDeck, emptySummary, type CardStateRow, type Deck, type DeckRow, type DeckWithSummary } from './deck-rows'
import { DeckCycleError, DeckHasCardsError, DeckLanguagesLockedError, DeckNotFoundError, InvalidDeckError, UnknownLanguageError } from './deck-errors'
import { normalizeDeckDraft, type DeckDraft, type NormalizedDeckDraft } from '../domain/deck-draft'
import { visibleRootDecksOfPair, type LanguagePairRef } from '../domain/deck-list'
import { summarizeDecks } from '../domain/deck-summary'
import { subtreeIds, wouldCreateCycle } from '../domain/deck-tree'
import { countCardsOfDecks, deleteCardSideGendersOfDecks, deleteCardSidesOfDecks, deleteCardsOfDecks, deleteCheckMarksOfDecks, deleteCompletedGamesOfDecks, deleteDecks, deleteProgressOfDecks, insertDeck, selectDeck, selectDeckAncestors, selectDeckId, selectDeckIfParentDiffers, selectDeckLanguages, selectDeckParents, selectDecksByName, selectDecksOfBranch, selectDecksOfLevel, selectFirstChildDeck, selectLanguageId, updateDeck, updateDeckHidden, updateDecksHidden } from './deck-statements'
import { selectCardStatesForSummaries, selectCardStatesOfBranch, selectCardStatesOfLevel, selectFirstDeckCard, selectFrontTextsOfCards } from './card-statements'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export type { Deck, DeckWithSummary }
export { DeckCycleError, DeckHasCardsError, DeckLanguagesLockedError, DeckNotFoundError, InvalidDeckError, UnknownLanguageError }

const DECK_DELETES = [
  deleteCardSideGendersOfDecks,
  deleteCardSidesOfDecks,
  deleteCompletedGamesOfDecks,
  deleteCheckMarksOfDecks,
  deleteProgressOfDecks,
  deleteCardsOfDecks,
  deleteDecks,
] as const

export class DeckRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date
  private readonly createId: () => string

  constructor(database: SqlDatabase, clock: () => Date = () => new Date(), createId: () => string = newId) {
    this.database = database
    this.clock = clock
    this.createId = createId
  }

  async list(): Promise<Deck[]> {
    const rows = await this.database.getAll<DeckRow>(selectDecksByName.sql)
    return rows.map(toDeck)
  }

  async getById(deckId: string): Promise<Deck | null> {
    const row = await this.database.getOptional<DeckRow>(selectDeck.sql, [deckId])
    return row === null ? null : toDeck(row)
  }

  async ancestors(deckId: string): Promise<Deck[]> {
    const rows = await this.database.getAll<DeckRow>(selectDeckAncestors.sql, [deckId])
    return rows.map(toDeck)
  }

  async listWithSummaries(): Promise<DeckWithSummary[]> {
    const decks = await this.list()
    const cardRows = await this.database.getAll<CardStateRow>(selectCardStatesForSummaries.sql)
    return this.withSummaries(decks, cardRows)
  }

  async listLevelWithSummaries(parentId: string | null): Promise<{ decks: DeckWithSummary[]; deckIdsWithCards: string[] }> {
    const rows = await this.database.getAll<DeckRow>(selectDecksOfLevel.sql, [parentId])
    const cardRows = await this.database.getAll<CardStateRow>(selectCardStatesOfLevel.sql, [parentId])
    return { decks: await this.withSummaries(rows.map(toDeck), cardRows), deckIdsWithCards: [...new Set(cardRows.map((row) => row.deck_id))] }
  }

  async listBranchWithSummaries(deckId: string): Promise<DeckWithSummary[]> {
    const rows = await this.database.getAll<DeckRow>(selectDecksOfBranch.sql, [deckId])
    const cardRows = await this.database.getAll<CardStateRow>(selectCardStatesOfBranch.sql, [deckId])
    return this.withSummaries(rows.map(toDeck), cardRows)
  }

  private async withSummaries(decks: readonly Deck[], cardRows: readonly CardStateRow[]): Promise<DeckWithSummary[]> {
    const summaries = summarizeDecks(
      decks,
      cardRows.map((row) => ({ id: row.card_id, deckId: row.deck_id, createdAt: row.created_at, state: toCardState(row) })),
      this.clock(),
    )
    const coverTexts = await this.frontTexts([...summaries.values()].flatMap((summary) => (summary.coverCardId === null ? [] : [summary.coverCardId])))
    return decks.map((deck) => {
      const summary = summaries.get(deck.id) ?? emptySummary()
      return { ...deck, summary, coverText: summary.coverCardId === null ? null : (coverTexts.get(summary.coverCardId) ?? null) }
    })
  }

  private async frontTexts(cardIds: readonly string[]): Promise<Map<string, string>> {
    if (cardIds.length === 0) return new Map()
    const rows = await this.database.getAll<{ card_id: string; text: string }>(selectFrontTextsOfCards.sql, [jsonIds(new Set(cardIds))])
    return new Map(rows.map((row) => [row.card_id, row.text]))
  }

  async create(ownerId: string, draft: DeckDraft): Promise<Deck> {
    return this.database.writeTransaction((transaction) => this.createIn(transaction, ownerId, draft))
  }

  async createIn(transaction: SqlExecutor, ownerId: string, draft: DeckDraft): Promise<Deck> {
    const normalized = this.validate(draft)
    await this.assertLanguagesExist(transaction, normalized)
    if (normalized.parentId !== null) {
      await this.requireDeck(transaction, normalized.parentId)
      await this.assertHoldsNoCards(transaction, normalized.parentId)
    }
    const now = this.clock().toISOString()
    const id = this.createId()
    await transaction.execute(
      insertDeck.sql,
      [
        id,
        ownerId,
        normalized.parentId,
        normalized.firstLanguageId,
        normalized.secondLanguageId,
        normalized.firstName,
        normalized.secondName,
        normalized.author,
        normalized.place,
        normalized.note,
        normalized.link,
        now,
        now,
        normalized.illustrationKey,
      ],
    )
    return { ...normalized, id, isHidden: false, createdAt: now, updatedAt: now }
  }

  async update(deckId: string, draft: DeckDraft): Promise<void> {
    const normalized = this.validate(draft)
    await this.database.writeTransaction(async (transaction) => {
      await this.requireDeck(transaction, deckId)
      await this.assertLanguagesExist(transaction, normalized)
      const current = await transaction.getOptional<{ first_language_id: number; second_language_id: number }>(selectDeckLanguages.sql, [deckId])
      const languagesChanged = current !== null && (Number(current.first_language_id) !== normalized.firstLanguageId || Number(current.second_language_id) !== normalized.secondLanguageId)
      if (languagesChanged) {
        const children = await transaction.getOptional<{ id: string }>(selectFirstChildDeck.sql, [deckId])
        if (children !== null) throw new DeckLanguagesLockedError(deckId)
      }
      if (normalized.parentId !== null) {
        await this.requireDeck(transaction, normalized.parentId)
        const moved = await transaction.getOptional<{ id: string }>(selectDeckIfParentDiffers.sql, [deckId, normalized.parentId])
        if (moved !== null) await this.assertHoldsNoCards(transaction, normalized.parentId)
        const refs = await transaction.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
        if (wouldCreateCycle(deckId, normalized.parentId, refs)) throw new DeckCycleError(deckId, normalized.parentId)
      }
      await transaction.execute(
        updateDeck.sql,
        [
          normalized.parentId,
          normalized.firstLanguageId,
          normalized.secondLanguageId,
          normalized.firstName,
          normalized.secondName,
          normalized.author,
          normalized.place,
          normalized.note,
          normalized.link,
          this.clock().toISOString(),
          deckId,
          normalized.illustrationKey,
        ],
      )
    })
  }

  async subtreeIds(deckId: string): Promise<string[]> {
    const refs = await this.database.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
    return subtreeIds(deckId, refs)
  }

  async setHidden(deckId: string, hidden: boolean): Promise<void> {
    await this.database.writeTransaction(async (transaction) => {
      await this.requireDeck(transaction, deckId)
      await transaction.execute(updateDeckHidden.sql, [
        hidden ? 1 : 0,
        this.clock().toISOString(),
        deckId,
      ])
    })
  }

  async visibleRootIdsOfPair(pair: LanguagePairRef): Promise<string[]> {
    return visibleRootDecksOfPair(await this.list(), pair).map((deck) => deck.id)
  }

  async subtreeIdsOf(deckIds: readonly string[]): Promise<string[]> {
    const refs = await this.database.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
    return [...new Set(deckIds.flatMap((deckId) => subtreeIds(deckId, refs)))]
  }

  async setHiddenMany(deckIds: readonly string[], hidden: boolean): Promise<void> {
    if (deckIds.length === 0) return
    await this.database.writeTransaction(async (transaction) => {
      for (const deckId of deckIds) await this.requireDeck(transaction, deckId)
      await transaction.execute(updateDecksHidden.sql, [hidden ? 1 : 0, this.clock().toISOString(), jsonIds(deckIds)])
    })
  }

  async deletionImpactMany(deckIds: readonly string[]): Promise<{ deckCount: number; cardCount: number }> {
    const ids = await this.subtreeIdsOf(deckIds)
    if (ids.length === 0) return { deckCount: 0, cardCount: 0 }
    const row = await this.database.getOptional<{ total: number }>(countCardsOfDecks.sql, [jsonIds(ids)])
    return { deckCount: ids.length, cardCount: Number(row?.total ?? 0) }
  }

  async deleteMany(deckIds: readonly string[]): Promise<void> {
    if (deckIds.length === 0) return
    await this.database.writeTransaction(async (transaction) => {
      for (const deckId of deckIds) await this.requireDeck(transaction, deckId)
      const refs = await transaction.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
      const ids = jsonIds(new Set(deckIds.flatMap((deckId) => subtreeIds(deckId, refs))))
      for (const statement of DECK_DELETES) await transaction.execute(statement.sql, [ids])
    })
  }

  async deletionImpact(deckId: string): Promise<{ deckCount: number; cardCount: number }> {
    await this.requireDeck(this.database, deckId)
    const ids = await this.subtreeIds(deckId)
    const row = await this.database.getOptional<{ total: number }>(countCardsOfDecks.sql, [jsonIds(ids)])
    return { deckCount: ids.length, cardCount: Number(row?.total ?? 0) }
  }

  async delete(deckId: string): Promise<void> {
    await this.database.writeTransaction(async (transaction) => {
      await this.requireDeck(transaction, deckId)
      const refs = await transaction.getAll<{ id: string; parentId: string | null }>(selectDeckParents.sql)
      const ids = jsonIds(subtreeIds(deckId, refs))
      for (const statement of DECK_DELETES) await transaction.execute(statement.sql, [ids])
    })
  }

  private validate(draft: DeckDraft): NormalizedDeckDraft {
    const result = normalizeDeckDraft(draft)
    if (!result.ok) throw new InvalidDeckError(result.error)
    return result.value
  }

  private async requireDeck(transaction: SqlExecutor, deckId: string): Promise<void> {
    const row = await transaction.getOptional<{ id: string }>(selectDeckId.sql, [deckId])
    if (row === null) throw new DeckNotFoundError(deckId)
  }

  private async assertHoldsNoCards(transaction: SqlExecutor, deckId: string): Promise<void> {
    const card = await transaction.getOptional<{ id: string }>(selectFirstDeckCard.sql, [deckId])
    if (card !== null) throw new DeckHasCardsError(deckId)
  }

  private async assertLanguagesExist(transaction: SqlExecutor, draft: NormalizedDeckDraft): Promise<void> {
    for (const languageId of new Set([draft.firstLanguageId, draft.secondLanguageId])) {
      const row = await transaction.getOptional<{ id: string }>(selectLanguageId.sql, [languageId])
      if (row === null) throw new UnknownLanguageError(languageId)
    }
  }
}

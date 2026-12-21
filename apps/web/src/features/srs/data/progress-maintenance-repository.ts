import { DomainError } from '@/shared/lib/errors'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'
import { countStartedCardsOfDecks, deleteCheckMarksOfCards, deleteCompletedGamesOfCards, selectCardIdsOfDecks, selectExcludedCardIds, selectNewCardBox, selectStartedCardIdsOfDecks, updateProgressExcluded, updateProgressRelearn, updateProgressStatisticsReset } from './statements'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'

export class NewBoxMissingError extends DomainError {
  readonly code = 'srs.new_box_missing'

  constructor() {
    super('The account has no Box 0 locally (srs_boxes not synced yet)')
  }
}

export class ProgressMaintenanceRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date

  constructor(database: SqlDatabase, clock: () => Date = () => new Date()) {
    this.database = database
    this.clock = clock
  }

  async resetStatistics(deckIds: readonly string[]): Promise<number> {
    if (deckIds.length === 0) return 0
    return this.database.writeTransaction(async (transaction) => {
      const box0 = await this.requireBox0(transaction)
      const now = this.clock().toISOString()
      const ids = (await transaction.getAll<{ id: string }>(selectCardIdsOfDecks.sql, [jsonIds(deckIds)])).map((row) => row.id)
      if (ids.length === 0) return 0
      const cards = jsonIds(ids)
      await transaction.execute(updateProgressStatisticsReset.sql, [box0, now, now, cards])
      await transaction.execute(deleteCompletedGamesOfCards.sql, [cards])
      await transaction.execute(deleteCheckMarksOfCards.sql, [cards])
      return ids.length
    })
  }

  async relearn(cardIds: readonly string[]): Promise<void> {
    if (cardIds.length === 0) return
    await this.database.writeTransaction((transaction) => this.relearnIn(transaction, cardIds))
  }

  async startedCardCount(deckIds: readonly string[]): Promise<number> {
    if (deckIds.length === 0) return 0
    const row = await this.database.getOptional<{ count: number }>(countStartedCardsOfDecks.sql, [jsonIds(deckIds)])
    return Number(row?.count ?? 0)
  }

  async relearnDeck(deckIds: readonly string[]): Promise<number> {
    if (deckIds.length === 0) return 0
    return this.database.writeTransaction(async (transaction) => {
      const ids = (await transaction.getAll<{ id: string }>(selectStartedCardIdsOfDecks.sql, [jsonIds(deckIds)])).map((row) => row.id)
      await this.relearnIn(transaction, ids)
      return ids.length
    })
  }

  private async relearnIn(transaction: SqlExecutor, cardIds: readonly string[]): Promise<void> {
    if (cardIds.length === 0) return
    const box0 = await this.requireBox0(transaction)
    const now = this.clock().toISOString()
    const cards = jsonIds(cardIds)
    await transaction.execute(updateProgressRelearn.sql, [box0, now, now, cards])
    await transaction.execute(deleteCompletedGamesOfCards.sql, [cards])
  }

  async setExcluded(cardIds: readonly string[], excluded: boolean): Promise<void> {
    if (cardIds.length === 0) return
    await this.database.execute(updateProgressExcluded.sql, [excluded ? 1 : 0, this.clock().toISOString(), jsonIds(cardIds)])
  }

  async excludedIds(cardIds: readonly string[]): Promise<Set<string>> {
    if (cardIds.length === 0) return new Set()
    const rows = await this.database.getAll<{ id: string }>(selectExcludedCardIds.sql, [jsonIds(cardIds)])
    return new Set(rows.map((row) => row.id))
  }

  private async requireBox0(transaction: SqlExecutor): Promise<string> {
    const box = await transaction.getOptional<{ id: string }>(selectNewCardBox.sql)
    if (box === null) throw new NewBoxMissingError()
    return box.id
  }
}

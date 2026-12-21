import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DomainError } from '@/shared/lib/errors'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { subtreeIds } from '../domain/deck-tree'
import { DeckNotFoundError, DeckRepository, type Deck } from './deck-repository'
import { selectDeckCardIds } from './card-statements'

export class DeckCopyIntoOwnTreeError extends DomainError {
  readonly code = 'deck.copy_into_own_tree'

  constructor(deckId: string, targetId: string) {
    super(`Deck ${deckId} cannot be copied under ${targetId}: that is the deck or one of its sub-decks`)
  }
}

export class DeckCopyPairMismatchError extends DomainError {
  readonly code = 'deck.copy_pair_mismatch'

  constructor(deckId: string, targetId: string) {
    super(`Deck ${deckId} cannot be copied under ${targetId}: different language pair`)
  }
}

export interface DeckCopyResult {
  deck: Deck
  deckCount: number
  cardCount: number
}

export async function copyDeckTree(database: SqlDatabase, ownerId: string, deckId: string, targetParentId: string | null, clock: () => Date = () => new Date()): Promise<DeckCopyResult> {
  const decks = new DeckRepository(database, clock)
  const cards = new CardRepository(database, clock)
  const all = await decks.list()
  const source = all.find((deck) => deck.id === deckId)
  if (source === undefined) throw new DeckNotFoundError(deckId)
  const treeIds = subtreeIds(deckId, all.map((deck) => ({ id: deck.id, parentId: deck.parentId })))
  if (targetParentId !== null) {
    if (treeIds.includes(targetParentId)) throw new DeckCopyIntoOwnTreeError(deckId, targetParentId)
    const target = all.find((deck) => deck.id === targetParentId)
    if (target === undefined) throw new DeckNotFoundError(targetParentId)
    if (target.firstLanguageId !== source.firstLanguageId || target.secondLanguageId !== source.secondLanguageId) throw new DeckCopyPairMismatchError(deckId, targetParentId)
  }

  const byId = new Map(all.map((deck) => [deck.id, deck]))
  return database.writeTransaction(async (transaction) => {
    const newIds = new Map<string, string>()
    let cardCount = 0
    let root: Deck | null = null
    let stamp = clock().getTime()
    for (const id of treeIds) {
      const original = byId.get(id)
      if (original === undefined) continue
      const parentId = id === deckId ? targetParentId : (newIds.get(original.parentId ?? '') ?? null)
      const copy = await decks.createIn(transaction, ownerId, {
        firstName: original.firstName,
        secondName: original.secondName,
        firstLanguageId: original.firstLanguageId,
        secondLanguageId: original.secondLanguageId,
        parentId,
        author: original.author,
      })
      newIds.set(id, copy.id)
      if (id === deckId) root = copy
      const cardIds = (
        await transaction.getAll<{ id: string }>(selectDeckCardIds.sql, [id])
      ).map((row) => row.id)
      await cards.copyManyToDeckIn(transaction, cardIds, copy.id, stamp)
      stamp += cardIds.length
      cardCount += cardIds.length
    }
    if (root === null) throw new DeckNotFoundError(deckId)
    return { deck: root, deckCount: newIds.size, cardCount }
  })
}

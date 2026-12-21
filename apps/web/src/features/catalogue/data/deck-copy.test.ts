import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { copyDeckTree, DeckCopyIntoOwnTreeError, DeckCopyPairMismatchError } from './deck-copy'
import { DeckNotFoundError, DeckRepository } from './deck-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('copyDeckTree (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let rootId: string
  let childId: string
  let otherId: string

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese'), ('3', 'de', 'German')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-3', 3, 1, 37, '2026-01-01')")
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 2 }
    rootId = (await decks.create(OWNER, { ...base, firstName: 'IELTS', parentId: null, author: 'Ann', note: 'my note', place: 'Hanoi', link: 'https://x.test' })).id
    childId = (await decks.create(OWNER, { ...base, firstName: 'Phrasal', parentId: rootId })).id
    otherId = (await decks.create(OWNER, { ...base, firstName: 'Travel', parentId: null })).id
    await decks.setHidden(childId, true)
  })

  const add = (deckId: string, first: string) => cards.create(OWNER, { deckId, first: { text: first }, second: { text: `${first} (vi)` } })

  it('copies the deck, its sub-decks (hidden too) and cards under the target, keeping the learning state', async () => {
    const leafId = (await decks.create(OWNER, { firstName: 'Leaf', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: rootId })).id
    const a = await add(leafId, 'ielts')
    await add(childId, 'give up')
    await database.execute("UPDATE card_progress SET box_id = 'box-3', attempt_count = 5, success_count = 4 WHERE id = ?", [a.id])

    const result = await copyDeckTree(database, OWNER, rootId, otherId)
    expect(result).toMatchObject({ deckCount: 3, cardCount: 2 })
    expect(result.deck).toMatchObject({ firstName: 'IELTS', parentId: otherId, author: 'Ann', note: null, place: null, link: null, isHidden: false })
    const copies = (await decks.list()).filter((deck) => deck.parentId === result.deck.id)
    const copyChild = copies.find((deck) => deck.firstName === 'Phrasal')
    const copyLeaf = copies.find((deck) => deck.firstName === 'Leaf')
    expect(copyChild).toMatchObject({ isHidden: false })
    expect((await cards.listByDeck(copyLeaf!.id)).map((card) => [card.first.text, card.boxPosition])).toEqual([['ielts', 3]])
    expect((await cards.listByDeck(copyChild!.id)).map((card) => card.first.text)).toEqual(['give up'])
    expect(await database.getAll('SELECT id FROM decks')).toHaveLength(7)
    expect((await cards.listByDeck(leafId)).map((card) => card.first.text)).toEqual(['ielts'])
    expect(await database.getAll('SELECT id FROM card_progress')).toHaveLength(4)
  })

  it('can put the copy at the top level', async () => {
    const result = await copyDeckTree(database, OWNER, otherId, null)
    expect(result.deck.parentId).toBeNull()
    expect(result).toMatchObject({ deckCount: 1, cardCount: 0 })
  })

  it('refuses the deck itself or its sub-decks as target, another pair and a missing deck, changing nothing', async () => {
    await add(childId, 'ielts')
    const german = await decks.create(OWNER, { firstName: 'Deutsch', secondName: '', firstLanguageId: 3, secondLanguageId: 2, parentId: null })
    await expect(copyDeckTree(database, OWNER, rootId, rootId)).rejects.toBeInstanceOf(DeckCopyIntoOwnTreeError)
    await expect(copyDeckTree(database, OWNER, rootId, childId)).rejects.toBeInstanceOf(DeckCopyIntoOwnTreeError)
    await expect(copyDeckTree(database, OWNER, rootId, german.id)).rejects.toBeInstanceOf(DeckCopyPairMismatchError)
    await expect(copyDeckTree(database, OWNER, rootId, 'nope')).rejects.toBeInstanceOf(DeckNotFoundError)
    await expect(copyDeckTree(database, OWNER, 'missing', null)).rejects.toBeInstanceOf(DeckNotFoundError)
    expect(await database.getAll('SELECT id FROM decks')).toHaveLength(4)
    expect(await database.getAll('SELECT id FROM cards')).toHaveLength(1)
  })
})

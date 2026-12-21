import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { countBranchCardTotal, listBranchCardIds, listBranchCards } from './card-branch'
import { CardRepository } from './card-repository'
import { readDeckCards } from './deck-detail-reader'
import { DeckRepository } from './deck-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('the cards of a branch', () => {
  let database: SqliteTestDatabase
  let decks: DeckRepository
  const id: Record<string, string> = {}
  let tick = 0

  async function deck(name: string, parent: string | null, hidden = false) {
    id[name] = (await decks.create(OWNER, { firstName: name, secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: parent === null ? null : (id[parent] as string) })).id
    if (hidden) await decks.setHidden(id[name] as string, true)
  }
  async function add(name: string, words: string[]) {
    const repository = new CardRepository(database, () => new Date(Date.UTC(2026, 10, 1, 0, (tick += 1))))
    for (const word of words) await repository.create(OWNER, { deckId: id[name] as string, first: { text: word }, second: { text: `${word}-vi` } })
  }
  const words = (list: { first: { text: string } }[]) => list.map((card) => card.first.text)

  beforeEach(async () => {
    tick = 0
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Tiếng Việt')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES ('box-0', 0, 0, 0)")
    decks = new DeckRepository(database)
    await deck('Root', null)
    await deck('Nouns', 'Root')
    await deck('Verbs', 'Root')
    await deck('Irregular', 'Verbs')
    await deck('Secret', 'Root', true)
    await deck('Deep', 'Secret')
    await deck('Other', null)
    await add('Nouns', ['tree', 'river'])
    await add('Irregular', ['go'])
    await add('Deep', ['hidden word'])
    await add('Other', ['apart'])
  })

  it('lists the cards of every level below the deck, oldest first, and leaves a hidden branch out', async () => {
    expect(words(await listBranchCards(database, id.Root as string))).toEqual(['tree', 'river', 'go'])
    expect(words(await listBranchCards(database, id.Verbs as string))).toEqual(['go'])
  })

  it('counts the same cards it lists, and reads a page of them', async () => {
    expect(await countBranchCardTotal(database, id.Root as string)).toBe(3)
    expect(words(await listBranchCards(database, id.Root as string, 2))).toEqual(['tree', 'river'])
    expect(await countBranchCardTotal(database, id.Other as string)).toBe(1)
  })

  it('gives the ids of the same cards for "select all", without reading their texts', async () => {
    const listed = (await listBranchCards(database, id.Root as string)).map((card) => card.id)
    expect(await listBranchCardIds(database, id.Root as string)).toEqual(listed)
  })

  it('reads the branch of a hidden deck itself (the page of a hidden deck still lists its own cards)', async () => {
    expect(words(await listBranchCards(database, id.Secret as string))).toEqual(['hidden word'])
  })

  it('keeps the deck\'s own list and the branch list apart: a deck of cards has the same cards either way', async () => {
    expect(words(await listBranchCards(database, id.Nouns as string))).toEqual(words(await new CardRepository(database).listByDeck(id.Nouns as string)))
    const own = await readDeckCards(database, id.Nouns as string, null)
    const branch = await readDeckCards(database, id.Nouns as string, null, true)
    expect(branch.total).toBe(own.total)
  })

  it('reads the branch through the page reader, with the total of the whole branch', async () => {
    const page = await readDeckCards(database, id.Root as string, 2, true)
    expect(words(page.cards)).toEqual(['tree', 'river'])
    expect(page.total).toBe(3)
  })
})

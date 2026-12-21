import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readCoverTerms } from './cover-terms'

describe('readCoverTerms (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase

  async function addDeck(id: string, parentId: string | null) {
    await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name, second_name, created_at) VALUES (?, ?, 1, 2, ?, '', '2026-11-01T00:00:00.000Z')", [id, parentId, id])
  }
  async function addCard(id: string, deckId: string, createdAt: string, first: string) {
    await database.execute('INSERT INTO cards (id, deck_id, created_at) VALUES (?, ?, ?)', [id, deckId, createdAt])
    await database.execute("INSERT INTO card_sides (id, card_id, side, text) VALUES (?, ?, 'first', ?)", [`${id}-first`, id, first])
    await database.execute("INSERT INTO card_sides (id, card_id, side, text) VALUES (?, ?, 'second', ?)", [`${id}-second`, id, `nghĩa ${first}`])
  }

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'ko', 'Korean'), ('2', 'vi', 'Vietnamese')")
  })

  it('returns an empty map without asking the database when there is no deck', async () => {
    expect((await readCoverTerms(database, [])).size).toBe(0)
  })

  it('returns the first words of the front side in card order, at most three', async () => {
    await addDeck('food', null)
    await addCard('c1', 'food', '2026-11-01T00:00:01.000Z', '김치찌개')
    await addCard('c2', 'food', '2026-11-01T00:00:02.000Z', '국수')
    await addCard('c3', 'food', '2026-11-01T00:00:03.000Z', '비빔밥')
    await addCard('c4', 'food', '2026-11-01T00:00:04.000Z', '떡볶이')
    const terms = await readCoverTerms(database, ['food'])
    expect(terms.get('food')).toEqual(['김치찌개', '국수', '비빔밥'])
  })

  it('leaves a deck without a card out of the map', async () => {
    await addDeck('empty', null)
    expect((await readCoverTerms(database, ['empty'])).has('empty')).toBe(false)
  })

  it('takes the words of the sub-decks for a deck that holds only sub-decks', async () => {
    await addDeck('topik', null)
    await addDeck('topik-1', 'topik')
    await addDeck('topik-2', 'topik')
    await addCard('a', 'topik-2', '2026-11-01T00:00:01.000Z', '여행')
    await addCard('b', 'topik-1', '2026-11-01T00:00:02.000Z', '토픽')
    const terms = await readCoverTerms(database, ['topik'])
    expect(terms.get('topik')).toEqual(expect.arrayContaining(['여행', '토픽']))
    expect(terms.get('topik')).toHaveLength(2)
  })

  it('puts the deck\'s own cards before its sub-decks\', even when the sub-deck card was created first, and keeps the first three', async () => {
    await addDeck('root', null)
    await addDeck('child', 'root')
    await addCard('c1', 'child', '2026-11-01T00:00:01.000Z', '지하철')
    await addCard('r1', 'root', '2026-11-01T00:00:04.000Z', '김치찌개')
    await addCard('r2', 'root', '2026-11-01T00:00:05.000Z', '여행')
    await addCard('r3', 'root', '2026-11-01T00:00:06.000Z', '공항')
    const terms = await readCoverTerms(database, ['root', 'child'])
    expect(terms.get('root')).toEqual(['김치찌개', '여행', '공항'])
    expect(terms.get('child')).toEqual(['지하철'])
  })

  it('fills the rest of the three with the sub-decks\' cards after the deck\'s own, each in the order it was created', async () => {
    await addDeck('root', null)
    await addDeck('child', 'root')
    await addCard('c2', 'child', '2026-11-01T00:00:02.000Z', '택시')
    await addCard('c1', 'child', '2026-11-01T00:00:01.000Z', '지하철')
    await addCard('r1', 'root', '2026-11-01T00:00:05.000Z', '김치찌개')
    const terms = await readCoverTerms(database, ['root'])
    expect(terms.get('root')).toEqual(['김치찌개', '지하철', '택시'])
  })

  it('keeps each deck to its own branch and skips empty front text', async () => {
    await addDeck('one', null)
    await addDeck('two', null)
    await addCard('x', 'one', '2026-11-01T00:00:01.000Z', 'agenda')
    await addCard('y', 'two', '2026-11-01T00:00:01.000Z', '')
    await addCard('z', 'two', '2026-11-01T00:00:02.000Z', 'budget')
    const terms = await readCoverTerms(database, ['one', 'two'])
    expect(terms.get('one')).toEqual(['agenda'])
    expect(terms.get('two')).toEqual(['budget'])
  })
})

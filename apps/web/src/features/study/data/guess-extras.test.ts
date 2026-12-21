import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readGuessExtras } from './guess-extras'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('readGuessExtras (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01')")
  })

  it('reads the meanings (second side) of the deck and its sub-decks, not of other decks', async () => {
    const decks = new DeckRepository(database)
    const cards = new CardRepository(database)
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 2 }
    const root = await decks.create(OWNER, { ...base, firstName: 'Root', parentId: null })
    const child = await decks.create(OWNER, { ...base, firstName: 'Child', parentId: root.id })
    const sibling = await decks.create(OWNER, { ...base, firstName: 'Sibling', parentId: root.id })
    const other = await decks.create(OWNER, { ...base, firstName: 'Other', parentId: null })
    const add = (deckId: string, first: string, second: string) => cards.create(OWNER, { deckId, first: { text: first }, second: { text: second } })
    await add(sibling.id, 'dog', 'chó')
    await add(child.id, 'cat', 'mèo')
    await add(other.id, 'cow', 'bò')
    const extras = await readGuessExtras(database, root.id)
    expect(extras.map((extra) => extra.text).sort()).toEqual(['chó', 'mèo'])
    expect(await readGuessExtras(database, 'missing')).toEqual([])
  })

  it('for the root reads the meanings under every root deck of the pair that is not hidden', async () => {
    const decks = new DeckRepository(database)
    const cards = new CardRepository(database)
    const add = (deckId: string, first: string, second: string) => cards.create(OWNER, { deckId, first: { text: first }, second: { text: second } })
    const root = (firstName: string, firstLanguageId: number, secondLanguageId: number) => decks.create(OWNER, { firstName, secondName: '', firstLanguageId, secondLanguageId, parentId: null })
    const one = await root('One', 1, 2)
    const two = await root('Two', 1, 2)
    const reversed = await root('Reversed', 2, 1)
    const hidden = await root('Hidden', 1, 2)
    await add(one.id, 'dog', 'chó')
    await add(two.id, 'cat', 'mèo')
    await add(reversed.id, 'bò', 'cow')
    await add(hidden.id, 'pig', 'lợn')
    await decks.setHidden(hidden.id, true)

    const extras = await readGuessExtras(database, { firstLanguageId: 1, secondLanguageId: 2 })
    expect(extras.map((extra) => extra.text).sort()).toEqual(['chó', 'mèo'])
  })
})

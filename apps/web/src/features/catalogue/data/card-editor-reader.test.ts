import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readCardEditor } from './card-editor-reader'
import { CardRepository } from './card-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('readCardEditor genders', () => {
  let database: SqliteTestDatabase
  let ids: number

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'de', 'German'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO genders (id, code) VALUES ('1', 'm'), ('2', 'f'), ('3', 'n')")
    await database.execute("INSERT INTO language_genders (id, language_id, gender_id) VALUES ('1-1', 1, 1), ('1-2', 1, 2), ('1-3', 1, 3)")
    await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name) VALUES ('deck', NULL, 1, 2, 'Deck')")
    ids = 0
  })

  const genderIdsOf = (rows: readonly { id: number }[]) => rows.map((row) => Number(row.id))

  it('offers the genders of each language, plus the ones the card carries that its language no longer offers', async () => {
    const card = await new CardRepository(database, () => new Date('2026-12-12T00:00:00Z'), () => `id-${++ids}`).create(OWNER, {
      deckId: 'deck',
      partOfSpeechId: null,
      first: { text: 'Kind', genderIds: [3] },
      second: { text: 'đứa trẻ' },
    })
    await database.execute("DELETE FROM language_genders WHERE id = '1-3'")

    const editing = await readCardEditor(database, 'deck', card.id)
    expect(genderIdsOf(editing.firstGenders)).toEqual([1, 2, 3])
    expect(genderIdsOf(editing.secondGenders)).toEqual([])

    const adding = await readCardEditor(database, 'deck', null)
    expect(genderIdsOf(adding.firstGenders)).toEqual([1, 2])
  })
})

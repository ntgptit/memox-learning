import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { loadSessionCards } from './learning-session'

class CountingDatabase extends SqliteTestDatabase {
  statements = 0
  override getAll<T>(sql: string, parameters?: readonly unknown[]): Promise<T[]> {
    this.statements += 1
    return super.getAll<T>(sql, parameters as never)
  }
}

describe('loadSessionCards on a large deck', () => {
  let database: CountingDatabase

  beforeEach(async () => {
    database = new CountingDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
    await database.execute("INSERT INTO decks (id, first_language_id, second_language_id, first_name) VALUES ('d', 1, 2, 'topik')")
  })

  const seed = async (count: number) => {
    const ids: string[] = []
    for (let index = 0; index < count; index += 1) {
      const id = `c${index}`
      ids.push(id)
      await database.execute('INSERT INTO cards (id, deck_id) VALUES (?, ?)', [id, 'd'])
      await database.execute("INSERT INTO card_sides (id, card_id, side, text, transcription) VALUES (?, ?, 'first', ?, ?)", [`${id}a`, id, `word${index}`, index === 3 ? 'ts' : null])
      if (index !== 5) await database.execute("INSERT INTO card_sides (id, card_id, side, text) VALUES (?, ?, 'second', ?)", [`${id}b`, id, `nghia${index}`])
    }
    return ids
  }

  it('reads every card with its languages, transcription and an empty missing side', async () => {
    const ids = await seed(8)
    const cards = await loadSessionCards(database, ids)
    expect(cards.size).toBe(8)
    expect(cards.get('c0')).toMatchObject({ front: { text: 'word0', lang: 'ko', languageLabel: 'KO' }, back: { text: 'nghia0', lang: 'vi', languageLabel: 'VI' } })
    expect(cards.get('c3')?.front.transcription).toBe('ts')
    expect(cards.get('c5')?.back.text).toBe('')
    expect(await loadSessionCards(database, ['missing'])).toEqual(new Map())
  })

  it('sends a handful of statements however many cards there are', async () => {
    const ids = await seed(1000)
    database.statements = 0
    const cards = await loadSessionCards(database, ids)
    expect(cards.size).toBe(1000)
    expect(database.statements).toBeLessThanOrEqual(12)
  })
})

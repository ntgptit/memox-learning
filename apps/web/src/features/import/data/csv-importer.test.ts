import { beforeEach, describe, expect, it } from 'vitest'

import { InvalidCardError } from '@/features/catalogue/data/card-repository'
import { InvalidDeckError, UnknownLanguageError } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { importCsvDeck, type CsvImport } from './csv-importer'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('importCsvDeck (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01')")
  })

  const side = (text: string) => ({ text })
  const request = (cards: CsvImport['cards']): CsvImport => ({
    deck: { firstName: 'Nature', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null },
    cards,
  })
  const counts = async () => ({
    decks: (await database.getAll('SELECT id FROM decks')).length,
    cards: (await database.getAll('SELECT id FROM cards')).length,
    sides: (await database.getAll('SELECT id FROM card_sides')).length,
    progress: (await database.getAll('SELECT id FROM card_progress')).length,
  })

  it('creates the deck and every card as a new card in Box 0, with the two sides', async () => {
    const result = await importCsvDeck(
      database,
      OWNER,
      request([
        { first: side('harvest'), second: side('mùa gặt') },
        { first: side('meadow'), second: side('đồng cỏ') },
      ]),
    )
    expect(result.created).toBe(2)
    expect(await counts()).toEqual({ decks: 1, cards: 2, sides: 4, progress: 2 })
    expect(await database.getAll('SELECT deck_id FROM cards')).toEqual([{ deck_id: result.deck.id }, { deck_id: result.deck.id }])
    expect(await database.getAll('SELECT box_id, attempt_count, success_count, is_excluded FROM card_progress')).toEqual([
      { box_id: 'box-0', attempt_count: 0, success_count: 0, is_excluded: 0 },
      { box_id: 'box-0', attempt_count: 0, success_count: 0, is_excluded: 0 },
    ])
    expect(await database.getOptional("SELECT transcription, example, note FROM card_sides WHERE text = 'harvest'")).toEqual({ transcription: null, example: null, note: null })
  })

  it('keeps the rows of the file in order when the deck lists its cards oldest first', async () => {
    const words = Array.from({ length: 30 }, (_, index) => `word${String(index).padStart(2, '0')}`)
    const { deck } = await importCsvDeck(database, OWNER, request(words.map((word) => ({ first: side(word), second: side(`${word}-vi`) }))))
    const listed = await database.getAll<{ text: string }>(
      "SELECT s.text FROM cards c JOIN card_sides s ON s.card_id = c.id AND s.side = 'first' WHERE c.deck_id = ? ORDER BY c.created_at, c.id",
      [deck.id],
    )
    expect(listed.map((row) => row.text)).toEqual(words)
  })

  it('imports nothing when the deck is refused: unknown language, no name', async () => {
    const cards = [{ first: side('a'), second: side('b') }]
    await expect(importCsvDeck(database, OWNER, { deck: { ...request(cards).deck, secondLanguageId: 99 }, cards })).rejects.toBeInstanceOf(UnknownLanguageError)
    await expect(importCsvDeck(database, OWNER, { deck: { ...request(cards).deck, firstName: ' ' }, cards })).rejects.toBeInstanceOf(InvalidDeckError)
    expect(await counts()).toEqual({ decks: 0, cards: 0, sides: 0, progress: 0 })
  })

  it('rolls the whole import back when one card is refused, the deck included', async () => {
    const cards = [
      { first: side('fine'), second: side('tốt') },
      { first: side('   '), second: side('x') },
    ]
    await expect(importCsvDeck(database, OWNER, request(cards))).rejects.toBeInstanceOf(InvalidCardError)
    expect(await counts()).toEqual({ decks: 0, cards: 0, sides: 0, progress: 0 })
  })

  it('creates just the deck when there are no cards', async () => {
    const result = await importCsvDeck(database, OWNER, request([]))
    expect(result.created).toBe(0)
    expect(await counts()).toEqual({ decks: 1, cards: 0, sides: 0, progress: 0 })
  })
})

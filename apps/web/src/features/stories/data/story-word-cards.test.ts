import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { addStoryWords, readSavedWordKeys, readStoryWords, readWordDecks } from './story-word-cards'

const OWNER = '00000000-0000-4000-8000-0000000000bb'
const PAIR = { firstLanguageId: 1, secondLanguageId: 2 }

function insert(database: SqliteTestDatabase, table: string, row: Record<string, string | number | null>) {
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row))
}

function deck(database: SqliteTestDatabase, id: string, name: string, extra: Record<string, string | number | null> = {}) {
  insert(database, 'decks', {
    id, owner_id: OWNER, parent_id: null, first_language_id: 1, second_language_id: 2, first_name: name, second_name: '', is_hidden: 0,
    created_at: '2026-01-01', updated_at: '2026-01-01', ...extra,
  })
}

function term(database: SqliteTestDatabase, id: string, paragraphId: string, chapterId: string, start: number, length: number, meaning: string | null) {
  insert(database, 'story_glossary_terms', {
    id, paragraph_id: paragraphId, chapter_id: chapterId, start_offset: start, char_count: length, source: 'manual', card_id: null, meanings: meaning === null ? '{}' : JSON.stringify({ 2: meaning }),
    transcription: null, part_of_speech_id: null, lemma: null, updated_at: null,
  })
}

describe('story words in decks (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01')")
    insert(database, 'story_chapters', { id: 'c2', story_id: 's1', position: 2, title: 'Two', word_count: 3, first_published_at: null, updated_at: null })
    insert(database, 'story_chapters', { id: 'c1', story_id: 's1', position: 1, title: 'One', word_count: 5, first_published_at: null, updated_at: null })
    insert(database, 'story_paragraphs', { id: 'p1', chapter_id: 'c1', position: 1, kind: 'text', body: '{"text":"I ate an apple. It was red."}', asset_id: null, caption: null, updated_at: null })
    insert(database, 'story_paragraphs', { id: 'p2', chapter_id: 'c2', position: 1, kind: 'text', body: '{"text":"An Apple and a pear!"}', asset_id: null, caption: null, updated_at: null })
    term(database, 't3', 'p2', 'c2', 15, 4, 'quả lê')
    term(database, 't2', 'p2', 'c2', 3, 5, 'quả táo')
    term(database, 't1', 'p1', 'c1', 9, 5, 'quả táo')
    term(database, 't4', 'p1', 'c1', 19, 3, null)
  })

  it('lists only the words with a meaning in the reading language (STY-79)', async () => {
    insert(database, 'story_glossary_terms', {
      id: 't5', paragraph_id: 'p1', chapter_id: 'c1', start_offset: 2, char_count: 3, source: 'manual', card_id: null, meanings: '{"3":"ăn"}',
      transcription: null, part_of_speech_id: null, lemma: null, updated_at: null,
    })
    expect((await readStoryWords(database, 's1', 3)).map((word) => [word.front, word.meaning])).toEqual([['ate', 'ăn']])
    expect(await readStoryWords(database, 's1', null)).toEqual([])
  })

  it('lists the words of every chapter in reading order, each front once and only with a meaning', async () => {
    const words = await readStoryWords(database, 's1', 2)
    expect(words.map((word) => [word.front, word.meaning, word.sentence])).toEqual([
      ['apple', 'quả táo', 'I ate an apple.'],
      ['pear', 'quả lê', 'An Apple and a pear!'],
    ])
  })

  it('offers the shown decks of the pair that hold no sub-decks', async () => {
    deck(database, 'd1', 'Fruit')
    deck(database, 'd2', 'Parent')
    deck(database, 'd3', 'Child', { parent_id: 'd2' })
    deck(database, 'd4', 'Hidden', { is_hidden: 1 })
    deck(database, 'd5', 'Reversed', { first_language_id: 2, second_language_id: 1 })
    expect(await readWordDecks(database, PAIR)).toEqual([
      { id: 'd3', name: 'Child' },
      { id: 'd1', name: 'Fruit' },
    ])
  })

  it('creates the story deck the first time, finds it the next time and reports the fronts already there', async () => {
    const words = await readStoryWords(database, 's1', 2)
    const request = { ownerId: OWNER, words, pair: PAIR, deckId: null, defaultDeckName: 'Từ truyện: Tale' }
    const first = await addStoryWords(database, request)
    expect(first).toMatchObject({ added: 2, duplicates: [] })
    const cards = await database.getAll<{ deck_id: string; side: string; text: string; example: string | null }>(
      'SELECT c.deck_id, s.side, s.text, s.example FROM cards c JOIN card_sides s ON s.card_id = c.id ORDER BY c.created_at, s.side',
    )
    expect(cards).toEqual([
      { deck_id: first.deckId, side: 'first', text: 'apple', example: 'I ate an apple.' },
      { deck_id: first.deckId, side: 'second', text: 'quả táo', example: null },
      { deck_id: first.deckId, side: 'first', text: 'pear', example: 'An Apple and a pear!' },
      { deck_id: first.deckId, side: 'second', text: 'quả lê', example: null },
    ])
    expect(await database.getAll('SELECT first_name FROM decks')).toEqual([{ first_name: 'Từ truyện: Tale' }])
    expect((await database.getAll('SELECT id FROM card_progress')).length).toBe(2)

    const again = await addStoryWords(database, request)
    expect(again).toEqual({ deckId: first.deckId, added: 0, duplicates: ['apple', 'pear'] })
    expect((await database.getAll('SELECT id FROM decks')).length).toBe(1)
  })

  it('reads the words saved in the story deck of the pair only, none before the deck exists (29.7, ST12)', async () => {
    expect(await readSavedWordKeys(database, PAIR, 'Từ truyện: Tale')).toEqual(new Set())
    const [apple, pear] = await readStoryWords(database, 's1', 2)
    await addStoryWords(database, { ownerId: OWNER, words: [apple!], pair: PAIR, deckId: null, defaultDeckName: 'Từ truyện: Tale' })
    deck(database, 'd1', 'Fruit')
    await addStoryWords(database, { ownerId: OWNER, words: [pear!], pair: PAIR, deckId: 'd1', defaultDeckName: 'unused' })
    await addStoryWords(database, { ownerId: OWNER, words: [pear!], pair: { firstLanguageId: 2, secondLanguageId: 1 }, deckId: null, defaultDeckName: 'Từ truyện: Tale' })
    expect(await readSavedWordKeys(database, PAIR, 'Từ truyện: Tale')).toEqual(new Set(['apple']))
  })

  it('adds to a deck the learner picked', async () => {
    deck(database, 'd1', 'Fruit')
    const [apple] = await readStoryWords(database, 's1', 2)
    expect(await addStoryWords(database, { ownerId: OWNER, words: [apple!], pair: PAIR, deckId: 'd1', defaultDeckName: 'unused' })).toEqual({ deckId: 'd1', added: 1, duplicates: [] })
  })
})

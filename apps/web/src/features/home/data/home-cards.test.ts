import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readCardFace, readFirstNewCardId } from './home-cards'

const USER = '00000000-0000-4000-8000-0000000000aa'

function insert(database: SqliteTestDatabase, table: string, row: Record<string, string | number | null>) {
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row))
}

const stamp = (at: string) => ({ owner_id: USER, created_at: at, updated_at: at })

function deck(database: SqliteTestDatabase, id: string, parentId: string | null = null, isHidden = 0) {
  insert(database, 'decks', { id, parent_id: parentId, first_language_id: 6, second_language_id: 7, first_name: id, second_name: '', author: null, place: null, note: null, link: null, is_hidden: isHidden, ...stamp('2026-12-01T00:00:00.000Z') })
}

function card(database: SqliteTestDatabase, id: string, deckId: string, text: string, createdAt: string, box: string | null = null, transcription: string | null = null) {
  insert(database, 'cards', { id, deck_id: deckId, part_of_speech_id: null, ...stamp(createdAt) })
  insert(database, 'card_sides', { id: `${id}-f`, card_id: id, side: 'first', text, transcription, example: null, note: null, ...stamp(createdAt) })
  insert(database, 'card_sides', { id: `${id}-s`, card_id: id, side: 'second', text: `nghĩa ${text}`, transcription: null, example: null, note: null, ...stamp(createdAt) })
  if (box !== null) insert(database, 'card_progress', { id, box_id: box, attempt_count: 0, success_count: 0, is_excluded: 0, last_answered_at: null, ...stamp(createdAt) })
}

describe('home cards (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    insert(database, 'languages', { id: '6', code: 'ko', iso639_3: 'kor', iso639_1: 'ko', name: 'Korean', native_name: 'Korean', locale: 'ko', sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'languages', { id: '7', code: 'vi', iso639_3: 'vie', iso639_1: 'vi', name: 'Vietnamese', native_name: 'Tiếng Việt', locale: 'vi', sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'srs_boxes', { id: 'b0', group_id: 'g', position: 0, name: 'New', has_custom_name: 0, review_interval_ms: 0, progress_percent: 0, wrong_answer_action: 'stay', ...stamp('2026-12-01T00:00:00.000Z') })
    insert(database, 'srs_boxes', { id: 'b1', group_id: 'g', position: 1, name: '1', has_custom_name: 0, review_interval_ms: 0, progress_percent: 10, wrong_answer_action: 'stay', ...stamp('2026-12-01T00:00:00.000Z') })
    deck(database, 'root')
    deck(database, 'child', 'root')
    deck(database, 'hidden', 'root', 1)
    deck(database, 'other')
  })

  it('reads the front of a card with its transcription, language, and optional second-side meaning', async () => {
    card(database, 'k1', 'root', '국수', '2026-12-02T00:00:00.000Z', 'b1', 'guk-su')
    expect(await readCardFace(database, 'k1')).toEqual({ text: '국수', transcription: 'guk-su', lang: 'ko', meaning: 'nghĩa 국수', meaningLang: 'vi' })
    database.raw.prepare("UPDATE card_sides SET text = '' WHERE id = 'k1-s'").run()
    expect(await readCardFace(database, 'k1')).toEqual({ text: '국수', transcription: 'guk-su', lang: 'ko', meaning: null, meaningLang: 'vi' })
    expect(await readCardFace(database, 'missing')).toBeNull()
  })

  it('finds the oldest new card of a deck and its visible sub-decks', async () => {
    card(database, 'learning', 'root', '학교', '2026-12-01T00:00:00.000Z', 'b1')
    card(database, 'hiddenNew', 'hidden', '숨김', '2026-12-01T00:00:00.000Z', 'b0')
    card(database, 'childNew', 'child', '비빔밥', '2026-12-02T00:00:00.000Z', 'b0')
    card(database, 'rootNew', 'root', '김치', '2026-12-03T00:00:00.000Z', 'b0')
    card(database, 'otherNew', 'other', '물', '2026-11-01T00:00:00.000Z', 'b0')
    expect(await readFirstNewCardId(database, 'root')).toBe('childNew')
    expect(await readFirstNewCardId(database, 'child')).toBe('childNew')
    database.raw.prepare("UPDATE card_progress SET is_excluded = 1 WHERE id = 'childNew'").run()
    expect(await readFirstNewCardId(database, 'root')).toBe('rootNew')
    expect(await readFirstNewCardId(database, 'nothing')).toBeNull()
  })
})

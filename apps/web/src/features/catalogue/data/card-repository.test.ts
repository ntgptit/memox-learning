import { beforeEach, describe, expect, it } from 'vitest'

import { DeckNotFoundError } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { CardNotFoundError, CardRepository, CopyToSameDeckError, DeckHasSubDecksError, DeckLanguageMismatchError, GenderNotAllowedError, InvalidCardError } from './card-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('CardRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: CardRepository
  let ids: number
  let now: Date

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'de', 'German'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO genders (id, code) VALUES ('1', 'm'), ('2', 'f'), ('3', 'n')")
    await database.execute("INSERT INTO language_genders (id, language_id, gender_id) VALUES ('1-1', 1, 1), ('1-2', 1, 2), ('1-3', 1, 3)")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-3', 3, 1, 37, '2026-01-01')")
    await database.execute(
      `INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name) VALUES
        ('root', NULL, 1, 2, 'Root'), ('child', 'root', 1, 2, 'Child'), ('other', NULL, 1, 2, 'Other')`,
    )
    ids = 0
    now = new Date('2026-11-10T12:00:00.000Z')
    repository = new CardRepository(database, () => now, () => `id-${++ids}`)
  })

  const draft = {
    deckId: 'child',
    partOfSpeechId: null,
    first: { text: ' Hund ', genderIds: [1] },
    second: { text: 'con chó', example: ' Con chó sủa. ' },
  }

  it('refuses cards in a deck that has sub-decks: create, edit-move, move and copy', async () => {
    const inLeaf = await repository.create(OWNER, draft)
    await expect(repository.create(OWNER, { ...draft, deckId: 'root' })).rejects.toBeInstanceOf(DeckHasSubDecksError)
    await expect(repository.update(inLeaf.id, { ...draft, deckId: 'root' })).rejects.toBeInstanceOf(DeckHasSubDecksError)
    await expect(repository.moveToDeck(inLeaf.id, 'root')).rejects.toBeInstanceOf(DeckHasSubDecksError)
    await expect(repository.copyManyToDeck([inLeaf.id], 'root')).rejects.toBeInstanceOf(DeckHasSubDecksError)
    expect(await repository.countByDeck('root')).toBe(0)
    expect(await repository.countByDeck('child')).toBe(1)
  })

  it('creates both sides, genders and Box 0 progress in one transaction', async () => {
    const card = await repository.create(OWNER, draft)
    expect(card).toMatchObject({
      id: 'id-1',
      deckId: 'child',
      boxPosition: 0,
      isExcluded: false,
      first: { text: 'Hund', genderIds: [1] },
      second: { text: 'con chó', example: 'Con chó sủa.', genderIds: [] },
    })
    const progress = await database.getAll('SELECT box_id, attempt_count, success_count, last_answered_at FROM card_progress')
    expect(progress).toEqual([{ box_id: 'box-0', attempt_count: 0, success_count: 0, last_answered_at: now.toISOString() }])
  })

  it('leaves box_id empty when the account boxes have not synced yet', async () => {
    await database.execute('DELETE FROM srs_boxes')
    const card = await repository.create(OWNER, draft)
    expect(card.boxPosition).toBeNull()
  })

  it('rejects invalid drafts, unknown decks and genders the language does not use, writing nothing', async () => {
    await expect(repository.create(OWNER, { ...draft, second: { text: ' ' } })).rejects.toBeInstanceOf(InvalidCardError)
    await expect(repository.create(OWNER, { ...draft, deckId: 'nope' })).rejects.toBeInstanceOf(DeckNotFoundError)
    await expect(repository.create(OWNER, { ...draft, second: { text: 'x', genderIds: [1] } })).rejects.toBeInstanceOf(GenderNotAllowedError)
    for (const table of ['cards', 'card_sides', 'card_side_genders', 'card_progress']) {
      expect(await database.getAll(`SELECT id FROM ${table}`)).toEqual([])
    }
  })

  it('keeps a gender the card already carries after its language stops offering it, but refuses adding it anew', async () => {
    const card = await repository.create(OWNER, { ...draft, first: { text: 'Kind', genderIds: [3] } })
    await database.execute("DELETE FROM language_genders WHERE id = '1-3'")
    await expect(repository.update(card.id, { ...draft, first: { text: 'Kinder', genderIds: [3] } })).resolves.toBeUndefined()
    expect((await repository.getById(card.id))?.first).toMatchObject({ text: 'Kinder', genderIds: [3] })
    await expect(repository.update(card.id, { ...draft, first: { text: 'Kinder', genderIds: [] } })).resolves.toBeUndefined()
    await expect(repository.update(card.id, { ...draft, first: { text: 'Kinder', genderIds: [3] } })).rejects.toBeInstanceOf(GenderNotAllowedError)
    await expect(repository.create(OWNER, { ...draft, first: { text: 'Haus', genderIds: [3] } })).rejects.toBeInstanceOf(GenderNotAllowedError)
    await expect(repository.update(card.id, { ...draft, second: { text: 'x', genderIds: [3] } })).rejects.toBeInstanceOf(GenderNotAllowedError)
  })

  it('edits content and genders without touching SRS progress', async () => {
    const card = await repository.create(OWNER, draft)
    await database.execute("UPDATE card_progress SET box_id = 'box-3', attempt_count = 4, success_count = 3 WHERE id = ?", [card.id])
    now = new Date('2026-11-11T08:00:00.000Z')
    await repository.update(card.id, { ...draft, deckId: 'other', first: { text: 'Katze', genderIds: [2, 3] } })
    const edited = await repository.getById(card.id)
    expect(edited).toMatchObject({ deckId: 'other', boxPosition: 3, first: { id: card.first.id, text: 'Katze', genderIds: [2, 3] }, updatedAt: now.toISOString() })
    expect(await database.getAll('SELECT attempt_count, success_count, last_answered_at FROM card_progress')).toEqual([
      { attempt_count: 4, success_count: 3, last_answered_at: '2026-11-10T12:00:00.000Z' },
    ])
    await expect(repository.update('nope', draft)).rejects.toBeInstanceOf(CardNotFoundError)
  })

  describe('change detection (WBS-CARD-DOM-006)', () => {
    const stamps = () =>
      database.getAll(
        `SELECT 'card' AS kind, id, updated_at FROM cards UNION ALL SELECT 'side', id, updated_at FROM card_sides UNION ALL SELECT 'gender', id, updated_at FROM card_side_genders ORDER BY kind, id`,
      )
    const later = () => {
      now = new Date('2026-11-12T09:00:00.000Z')
    }

    it('writes nothing when a card is saved unchanged', async () => {
      const card = await repository.create(OWNER, { ...draft, partOfSpeechId: null })
      const before = await stamps()
      later()
      await repository.update(card.id, draft)
      expect(await stamps()).toEqual(before)
    })

    it('inserts one gender row and writes no side or card row when a gender is added', async () => {
      const card = await repository.create(OWNER, draft)
      const before = await stamps()
      later()
      await repository.update(card.id, { ...draft, first: { ...draft.first, genderIds: [1, 2] } })
      const after = await stamps()
      expect(after.filter((row) => (row as { kind: string }).kind !== 'gender')).toEqual(before.filter((row) => (row as { kind: string }).kind !== 'gender'))
      expect(after.filter((row) => (row as { kind: string }).kind === 'gender')).toHaveLength(2)
      expect(await database.getAll('SELECT gender_id FROM card_side_genders ORDER BY gender_id')).toEqual([{ gender_id: 1 }, { gender_id: 2 }])
    })

    it('updates only the side whose text changed and keeps the card row', async () => {
      const card = await repository.create(OWNER, draft)
      const before = await stamps()
      later()
      await repository.update(card.id, { ...draft, second: { ...draft.second, text: 'chó' } })
      const changed = (await stamps()).filter((row, index) => JSON.stringify(row) !== JSON.stringify(before[index]))
      expect(changed).toEqual([{ kind: 'side', id: card.second.id, updated_at: now.toISOString() }])
    })

    it('keeps the part of speech and the note of a card through an edit of the text', async () => {
      await database.execute("INSERT INTO parts_of_speech (id, code) VALUES ('1', 'noun')")
      const card = await repository.create(OWNER, { ...draft, partOfSpeechId: 1, first: { ...draft.first, note: 'masculine' } })
      later()
      await repository.update(card.id, { ...draft, partOfSpeechId: 1, first: { ...draft.first, note: 'masculine', text: 'Hunde' } })
      expect(await database.getOptional('SELECT part_of_speech_id FROM cards WHERE id = ?', [card.id])).toEqual({ part_of_speech_id: 1 })
      expect(await database.getOptional("SELECT text, note FROM card_sides WHERE card_id = ? AND side = 'first'", [card.id])).toEqual({ text: 'Hunde', note: 'masculine' })
    })
  })

  it('moves a card to another deck of the same language pair, keeping sides and progress', async () => {
    const card = await repository.create(OWNER, draft)
    await database.execute("UPDATE card_progress SET box_id = 'box-3', attempt_count = 4 WHERE id = ?", [card.id])
    now = new Date('2026-11-12T09:00:00.000Z')
    await repository.moveToDeck(card.id, 'other')
    expect(await repository.getById(card.id)).toMatchObject({ deckId: 'other', boxPosition: 3, first: { id: card.first.id, text: 'Hund' }, updatedAt: now.toISOString() })
    expect(await database.getAll('SELECT attempt_count FROM card_progress')).toEqual([{ attempt_count: 4 }])
    now = new Date('2026-11-13T09:00:00.000Z')
    await repository.moveToDeck(card.id, 'other')
    expect((await repository.getById(card.id))?.updatedAt).toBe('2026-11-12T09:00:00.000Z')
  })

  it('refuses to move a card to a missing deck or to a deck with another language pair', async () => {
    const card = await repository.create(OWNER, draft)
    await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name) VALUES ('swapped', NULL, 2, 1, 'Swapped')")
    await expect(repository.moveToDeck(card.id, 'nope')).rejects.toBeInstanceOf(DeckNotFoundError)
    await expect(repository.moveToDeck(card.id, 'swapped')).rejects.toBeInstanceOf(DeckLanguageMismatchError)
    await expect(repository.update(card.id, { ...draft, deckId: 'swapped' })).rejects.toBeInstanceOf(DeckLanguageMismatchError)
    await expect(repository.moveToDeck('missing', 'other')).rejects.toBeInstanceOf(CardNotFoundError)
    expect((await repository.getById(card.id))?.deckId).toBe('child')
  })

  it('deletes the card with everything that hangs off it', async () => {
    const card = await repository.create(OWNER, draft)
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', ?, 1)", [card.id])
    await database.execute("INSERT INTO card_check_marks (id, card_id, source) VALUES ('m', ?, 'check')", [card.id])
    await repository.delete(card.id)
    for (const table of ['cards', 'card_sides', 'card_side_genders', 'card_progress', 'card_completed_games', 'card_check_marks']) {
      expect(await database.getAll(`SELECT id FROM ${table}`)).toEqual([])
    }
    await expect(repository.delete(card.id)).rejects.toBeInstanceOf(CardNotFoundError)
  })

  it('lists a page of a deck in creation order, counts its cards, and lists their ids without texts', async () => {
    for (let index = 0; index < 5; index += 1) {
      now = new Date(Date.UTC(2026, 10, 10, 12, 0, index))
      await repository.create(OWNER, { ...draft, deckId: 'other', first: { text: `w${index}` } })
    }
    await repository.create(OWNER, { ...draft, deckId: 'child', first: { text: 'elsewhere' } })
    expect((await repository.listByDeck('other', 3)).map((card) => card.first.text)).toEqual(['w0', 'w1', 'w2'])
    expect((await repository.listByDeck('other')).map((card) => card.first.text)).toEqual(['w0', 'w1', 'w2', 'w3', 'w4'])
    expect(await repository.countByDeck('other')).toBe(5)
    expect(await repository.countByDeck('empty-deck')).toBe(0)
    const listed = await repository.listByDeck('other')
    expect(await repository.idsByDeck('other')).toEqual(listed.map((card) => card.id))
  })

  it('lists each card with its box, exclusion, last answer and box interval, the inputs of its group and due (BUSINESS_RULES §1.2, §1.3)', async () => {
    const texts = ['new', 'no-progress', 'learning', 'excluded', 'unboxed']
    const cards = []
    for (const [index, text] of texts.entries()) {
      now = new Date(Date.UTC(2026, 10, 10, 12, 0, index))
      cards.push(await repository.create(OWNER, { ...draft, deckId: 'other', first: { text } }))
    }
    await database.execute('DELETE FROM card_progress WHERE id = ?', [cards[1]!.id])
    await database.execute("UPDATE card_progress SET box_id = 'box-3' WHERE id IN (?, ?)", [cards[2]!.id, cards[3]!.id])
    await database.execute('UPDATE card_progress SET is_excluded = 1 WHERE id = ?', [cards[3]!.id])
    await database.execute("UPDATE card_progress SET box_id = 'gone' WHERE id = ?", [cards[4]!.id])
    const listed = await repository.listByDeck('other')
    expect(listed.map((card) => [card.first.text, card.boxPosition, card.isExcluded, card.isUnboxed, card.lastAnsweredAt, card.reviewIntervalMs])).toEqual([
      ['new', 0, false, false, '2026-11-10T12:00:00.000Z', 0],
      ['no-progress', null, false, false, null, null],
      ['learning', 3, false, false, '2026-11-10T12:00:02.000Z', 1],
      ['excluded', 3, true, false, '2026-11-10T12:00:03.000Z', 1],
      ['unboxed', null, false, true, '2026-11-10T12:00:04.000Z', null],
    ])
  })

  it('moves or deletes several cards in one transaction: a bad one changes nothing', async () => {
    const first = await repository.create(OWNER, draft)
    const second = await repository.create(OWNER, { ...draft, first: { text: 'Katze' } })
    await repository.moveManyToDeck([first.id, second.id], 'other')
    expect((await repository.listByDeck('other')).map((card) => card.first.text).sort()).toEqual(['Hund', 'Katze'])

    await expect(repository.moveManyToDeck([first.id, 'missing'], 'child')).rejects.toBeInstanceOf(CardNotFoundError)
    expect((await repository.getById(first.id))?.deckId).toBe('other')
    await expect(repository.deleteMany([first.id, 'missing'])).rejects.toBeInstanceOf(CardNotFoundError)
    expect(await database.getAll('SELECT id FROM cards')).toHaveLength(2)

    await repository.deleteMany([first.id, second.id])
    for (const table of ['cards', 'card_sides', 'card_progress']) expect(await database.getAll(`SELECT id FROM ${table}`)).toEqual([])
  })

  it('copies cards into another deck of the pair as new cards that keep the learning state (UC-CAT-07)', async () => {
    const card = await repository.create(OWNER, { ...draft, first: { text: 'Hund', transcription: '/hʊnt/', note: 'noun', genderIds: [1] } })
    await database.execute("UPDATE card_progress SET box_id = 'box-3', attempt_count = 4, success_count = 3, is_excluded = 1 WHERE id = ?", [card.id])
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', ?, 1)", [card.id])
    now = new Date('2026-11-12T09:00:00.000Z')

    expect(await repository.copyManyToDeck([card.id], 'other')).toBe(1)
    const [copy] = await repository.listByDeck('other')
    expect(copy).toMatchObject({ first: { text: 'Hund', transcription: '/hʊnt/', note: 'noun', genderIds: [1] }, boxPosition: 3, isExcluded: true, createdAt: now.toISOString() })
    expect(copy?.id).not.toBe(card.id)
    expect(copy?.first.id).not.toBe(card.first.id)
    expect(await database.getAll('SELECT attempt_count, success_count FROM card_progress WHERE id = ?', [copy?.id])).toEqual([{ attempt_count: 4, success_count: 3 }])
    expect((await repository.getById(card.id))?.deckId).toBe('child')
    expect(await database.getAll('SELECT card_id FROM card_completed_games')).toEqual([{ card_id: card.id }])
  })

  it('refuses to copy into the same deck, a missing deck or another language pair, changing nothing', async () => {
    const card = await repository.create(OWNER, draft)
    await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name) VALUES ('swapped', NULL, 2, 1, 'Swapped')")
    await expect(repository.copyManyToDeck([card.id], 'child')).rejects.toBeInstanceOf(CopyToSameDeckError)
    await expect(repository.copyManyToDeck([card.id], 'nope')).rejects.toBeInstanceOf(DeckNotFoundError)
    await expect(repository.copyManyToDeck([card.id], 'swapped')).rejects.toBeInstanceOf(DeckLanguageMismatchError)
    await expect(repository.copyManyToDeck([card.id, 'missing'], 'other')).rejects.toBeInstanceOf(CardNotFoundError)
    expect(await database.getAll('SELECT id FROM cards')).toHaveLength(1)
  })

  it('lists a deck in creation order', async () => {
    await repository.create(OWNER, draft)
    now = new Date('2026-11-10T12:00:01.000Z')
    await repository.create(OWNER, { ...draft, first: { text: 'Katze' } })
    expect((await repository.listByDeck('child')).map((card) => card.first.text)).toEqual(['Hund', 'Katze'])
    expect(await repository.listByDeck('other')).toEqual([])
  })

  it('finds same-side duplicates across the root deck tree only (BR-WORD-04/05)', async () => {
    const hund = await repository.create(OWNER, draft)
    await repository.create(OWNER, { ...draft, deckId: 'other', first: { text: 'Katze' } })
    expect(await repository.findDuplicates({ ...draft, deckId: 'root', first: { text: 'HUND' }, second: { text: 'khác' } })).toEqual([
      { side: 'first', cardId: hund.id, text: 'Hund' },
    ])
    expect(await repository.findDuplicates({ ...draft, first: { text: 'Katze' }, second: { text: 'x' } })).toEqual([])
    expect(await repository.findDuplicates({ ...draft, first: { text: 'con chó' }, second: { text: 'x' } })).toEqual([])
    expect(await repository.findDuplicates(draft, hund.id)).toEqual([])
  })

  it('looks in every root deck of the language pair when asked (BR-WSET-007)', async () => {
    const katze = await repository.create(OWNER, { ...draft, deckId: 'other', first: { text: 'Katze' } })
    const probe = { ...draft, first: { text: 'katze' }, second: { text: 'x' } }
    expect(await repository.findDuplicates(probe)).toEqual([])
    expect(await repository.findDuplicates(probe, undefined, { allDecks: true })).toEqual([{ side: 'first', cardId: katze.id, text: 'Katze' }])
    expect(await repository.findDuplicates({ ...probe, first: { text: 'x' }, second: { text: 'katze' } }, undefined, { allDecks: true })).toEqual([])
    expect(await repository.findDuplicates(probe, katze.id, { allDecks: true })).toEqual([])
  })

  it('searches both sides, ignoring case and diacritics, optionally within decks', async () => {
    const hund = await repository.create(OWNER, draft)
    now = new Date('2026-11-10T12:00:01.000Z')
    await repository.create(OWNER, { ...draft, deckId: 'other', first: { text: 'Katze' }, second: { text: 'con mèo', note: 'Đường phố' } })
    expect((await repository.search('CHO')).map((card) => card.id)).toEqual([hund.id])
    expect((await repository.search('meo duong')).map((card) => card.first.text)).toEqual(['Katze'])
    expect((await repository.search('hund chó')).map((card) => card.first.text)).toEqual(['Hund'])
    expect(await repository.search('katze', { deckIds: ['child'] })).toEqual([])
    expect(await repository.search('katze', { deckIds: [] })).toEqual([])
    expect(await repository.search('  ')).toEqual([])
  })

  it('lists the best fit first, ranked before the limit', async () => {
    await repository.create(OWNER, { ...draft, first: { text: '직원' }, second: { text: 'Nhân viên (làm ở công ty; thành viên)' } })
    now = new Date('2026-11-10T12:00:01.000Z')
    await repository.create(OWNER, { ...draft, first: { text: '성공적' }, second: { text: 'Mang tính thành công' } })
    now = new Date('2026-11-10T12:00:02.000Z')
    await repository.create(OWNER, { ...draft, first: { text: '성공' }, second: { text: 'Success / Thành công' } })
    expect((await repository.search('thanh cong')).map((card) => card.first.text)).toEqual(['성공', '성공적', '직원'])
    expect((await repository.search('thanh cong', { limit: 1 })).map((card) => card.first.text)).toEqual(['성공'])
  })
})

import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { savePreference } from '@/features/preferences/data/preferences-repository'

import { openReviewSession, readBoxPercents, readBoxPositions, recordReviewAnswer, forgetReviewCard, recordReviewRetry, startReviewRound } from './review-session'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000
const NOW = new Date('2026-11-10T09:00:00.000Z')

describe('review session (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let deckId: string

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
    await database.execute(
      `INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES
        ('box-0', 0, 0, 0, 'move_to_first_box', '2026-01-01'),
        ('box-1', 1, ${DAY}, 12, 'move_to_first_box', '2026-01-01'),
        ('box-2', 2, ${2 * DAY}, 25, 'move_to_first_box', '2026-01-01'),
        ('box-100', 100, 0, 100, 'move_to_first_box', '2026-01-01')`,
    )
    deckId = (await decks().create(OWNER, { firstName: 'Nature', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })).id
  })

  function decks() {
    return new DeckRepository(database)
  }

  let created = 0
  async function card(text: string, box: string, daysAgo: number, inDeck = deckId) {
    const clock = () => new Date(Date.UTC(2026, 0, 1, 0, created++))
    const createdCard = await new CardRepository(database, clock).create(OWNER, { deckId: inDeck, first: { text }, second: { text: `${text}-vi` } })
    await database.execute('UPDATE card_progress SET box_id = ?, last_answered_at = ? WHERE id = ?', [box, new Date(NOW.getTime() - daysAgo * DAY).toISOString(), createdCard.id])
    return createdCard.id
  }

  it('reports a missing deck and a deck with nothing due', async () => {
    expect(await openReviewSession(database, { ownerId: OWNER, scope: OWNER, now: NOW })).toEqual({ kind: 'deckMissing' })
    await card('fresh', 'box-1', 0)
    expect(await openReviewSession(database, { ownerId: OWNER, scope: deckId, now: NOW })).toMatchObject({ kind: 'nothingDue' })
  })

  it('asks the due cards of the deck and its visible sub-decks, in the chosen box order', async () => {
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 2 }
    const treeRoot = await decks().create(OWNER, { ...base, firstName: 'Tree', parentId: null })
    const own = await decks().create(OWNER, { ...base, firstName: 'Own', parentId: treeRoot.id })
    const inBox2 = await card('tree', 'box-2', 3, own.id)
    const inBox1 = await card('leaf', 'box-1', 2, own.id)
    await card('new', 'box-0', 9, own.id)
    const visible = await decks().create(OWNER, { ...base, firstName: 'Sub', parentId: treeRoot.id })
    const inSub = await card('root', 'box-1', 2, visible.id)
    const hidden = await decks().create(OWNER, { ...base, firstName: 'Hidden', parentId: treeRoot.id })
    await card('secret', 'box-1', 2, hidden.id)
    await decks().setHidden(hidden.id, true)
    await database.execute("INSERT INTO study_settings (id, shuffle_cards, window_size) VALUES (?, 0, 5)", [OWNER])

    const opened = await openReviewSession(database, { ownerId: OWNER, scope: treeRoot.id, now: NOW })
    if (opened.kind !== 'ready') throw new Error(opened.kind)
    expect(opened.queue).toEqual([inBox1, inSub, inBox2])

    await savePreference(database, OWNER, 'srs.repeat_order', 'descending')
    const reversed = await openReviewSession(database, { ownerId: OWNER, scope: treeRoot.id, now: NOW })
    if (reversed.kind !== 'ready') throw new Error(reversed.kind)
    expect(reversed.queue).toEqual([inBox2, inBox1, inSub])
    expect(opened.cards.get(inBox1)).toMatchObject({ front: { text: 'leaf', lang: 'en' }, back: { text: 'leaf-vi', lang: 'vi' } })
  })

  describe('from the root of the deck tree (BUSINESS_RULES §6b)', () => {
    const pair = { firstLanguageId: 1, secondLanguageId: 2 }
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 2 }

    it('asks the due cards of every visible root deck of the pair with their visible sub-decks, and no other pair', async () => {
      await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('3', 'ko', 'Korean', 'ltr')")
      await database.execute("INSERT INTO study_settings (id, shuffle_cards, window_size) VALUES (?, 0, 5)", [OWNER])
      const inFirstRoot = await card('leaf', 'box-1', 2)
      await card('fresh', 'box-1', 0)
      const tree = await decks().create(OWNER, { ...base, firstName: 'Tree', parentId: null })
      const sub = await decks().create(OWNER, { ...base, firstName: 'Sub', parentId: tree.id })
      const inSub = await card('root', 'box-2', 3, sub.id)
      const hiddenSub = await decks().create(OWNER, { ...base, firstName: 'Hidden sub', parentId: tree.id })
      await card('secret', 'box-1', 2, hiddenSub.id)
      await decks().setHidden(hiddenSub.id, true)
      const hiddenRoot = await decks().create(OWNER, { ...base, firstName: 'Hidden root', parentId: null })
      await card('archived', 'box-1', 2, hiddenRoot.id)
      await decks().setHidden(hiddenRoot.id, true)
      const otherPair = await decks().create(OWNER, { firstName: 'Korean', secondName: '', firstLanguageId: 3, secondLanguageId: 2, parentId: null })
      await card('나무', 'box-1', 2, otherPair.id)
      const reversedPair = await decks().create(OWNER, { firstName: 'Reversed', secondName: '', firstLanguageId: 2, secondLanguageId: 1, parentId: null })
      await card('cây', 'box-1', 2, reversedPair.id)

      const opened = await openReviewSession(database, { ownerId: OWNER, scope: pair, now: NOW })
      if (opened.kind !== 'ready') throw new Error(opened.kind)
      expect(opened.deck).toBeNull()
      expect(opened.languages).toEqual(pair)
      expect(opened.queue).toEqual([inFirstRoot, inSub])
      await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId: inFirstRoot, outcome: 'correct', now: NOW })
      const again = await openReviewSession(database, { ownerId: OWNER, scope: pair, now: NOW })
      if (again.kind !== 'ready') throw new Error(again.kind)
      expect(again.queue).toEqual([inSub])
    })

    it('has nothing due for a pair without due cards or without decks, instead of a missing deck', async () => {
      await card('fresh', 'box-1', 0)
      expect(await openReviewSession(database, { ownerId: OWNER, scope: pair, now: NOW })).toEqual({ kind: 'nothingDue', deck: null })
      expect(await openReviewSession(database, { ownerId: OWNER, scope: { firstLanguageId: 2, secondLanguageId: 1 }, now: NOW })).toEqual({ kind: 'nothingDue', deck: null })
    })
  })

  it('stores an answer with its box, round mark and day statistics in one go', async () => {
    const cardId = await card('leaf', 'box-1', 2)
    const effect = await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId, outcome: 'correct', now: NOW })
    expect(effect.boxPosition).toBe(2)
    expect(await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [cardId])).toEqual({
      box_id: 'box-2',
      attempt_count: 1,
      success_count: 1,
    })
    expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'repeat'")).toEqual([{ card_id: cardId }])
    expect(await database.getOptional('SELECT right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')).toEqual({ right_repeat_count: 1, wrong_repeat_count: 0 })
    expect(await database.getAll('SELECT status FROM study_day_cards')).toEqual([{ status: 'repeated' }])

    expect(await openReviewSession(database, { ownerId: OWNER, scope: deckId, now: NOW })).toMatchObject({ kind: 'nothingDue' })
  })

  it('a retry on the same Guess question writes day statistics only: no box, no counters, no round mark (Q-F1, AC-G13)', async () => {
    const cardId = await card('tree', 'box-2', 3)
    const base = { ownerId: OWNER, deviceId: 'phone', cardId, now: NOW, game: 'guess' as const }
    await recordReviewAnswer(database, { ...base, outcome: 'wrong' })
    const afterFirst = await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [cardId])
    expect(afterFirst).toEqual({ box_id: 'box-1', attempt_count: 1, success_count: 0 })
    const marks = await database.getAll('SELECT card_id FROM card_check_marks')

    await recordReviewRetry(database, { ...base, correct: false })
    await recordReviewRetry(database, { ...base, correct: true })
    expect(await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [cardId])).toEqual(afterFirst)
    expect(await database.getAll('SELECT card_id FROM card_check_marks')).toEqual(marks)
    expect(await database.getOptional('SELECT right_count, wrong_count, right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')).toEqual({
      right_count: 0,
      wrong_count: 0,
      right_repeat_count: 1,
      wrong_repeat_count: 2,
    })
  })

  it('countDay false writes the box change but no day statistics (Fill "Show answer" then "Try again", BR-TYPE-018)', async () => {
    const cardId = await card('tree', 'box-2', 3)
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId, outcome: 'wrong', now: NOW, game: 'fill', countDay: false })
    expect(await database.getOptional('SELECT box_id, attempt_count FROM card_progress WHERE id = ?', [cardId])).toEqual({ box_id: 'box-1', attempt_count: 1 })
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
    expect(await database.getAll('SELECT id FROM study_day_cards')).toEqual([])
  })

  it('"I forgot this word" sends the card to Box 0, clears its game progress and writes no day statistics (BR-SRS-018)', async () => {
    const cardId = await card('tree', 'box-2', 3)
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1','guess',1)")
    await database.execute("INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES ('cg', ?, ?, '1', '2026-01-01', '2026-01-01')", [OWNER, cardId])
    const effect = await forgetReviewCard(database, { ownerId: OWNER, cardId, now: NOW, mode: 'check' })
    expect(effect.boxPosition).toBe(0)
    expect(await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [cardId])).toEqual({ box_id: 'box-0', attempt_count: 1, success_count: 0 })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
    expect(await database.getAll('SELECT id FROM study_day_cards')).toEqual([])
  })

  it('opens with the box position of each asked card, and reads a changed position after an answer (W-11)', async () => {
    const low = await card('low', 'box-1', 2)
    const high = await card('high', 'box-2', 3)
    const opened = await openReviewSession(database, { ownerId: OWNER, scope: deckId, now: NOW })
    if (opened.kind !== 'ready') throw new Error(opened.kind)
    expect(Object.fromEntries(opened.boxPositions)).toEqual({ [low]: 1, [high]: 2 })
    expect(Object.fromEntries(opened.boxPercents)).toEqual({ 0: 0, 1: 12, 2: 25, 100: 100 })
    expect(opened.boxPercents.get(opened.boxPositions.get(high)!)).toBe(25)
    const effect = await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId: high, outcome: 'wrong', now: NOW })
    expect(effect.boxPosition).toBe(1)
    expect((await readBoxPositions(database, [high])).get(high)).toBe(effect.boxPosition)
    expect((await readBoxPercents(database)).get(effect.boxPosition)).toBe(12)
  })

  it('a card with no progress row or no box reads as Box 0; nothing asked reads nothing', async () => {
    const bare = (await new CardRepository(database).create(OWNER, { deckId, first: { text: 'bare' }, second: { text: 'bare-vi' } })).id
    await database.execute('DELETE FROM card_progress WHERE id = ?', [bare])
    expect((await readBoxPositions(database, [bare])).get(bare)).toBe(0)
    expect((await readBoxPositions(database, [])).size).toBe(0)
  })

  it.each(['repeat_intermediate', 'check'] as const)('wrong Match pairs only update daily stats in %s', async (mode) => {
    const cardId = await card('tree', 'box-2', 3)
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('cg', ?, '1')", [cardId])
    await database.execute('INSERT INTO card_check_marks (id, card_id, source) VALUES (?, ?, ?)', ['mark', cardId, mode])
    const before = await database.getOptional('SELECT * FROM card_progress WHERE id = ?', [cardId])
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId, outcome: 'wrong', now: NOW, mode, game: 'match', matchAttempt: true })
    expect(await database.getOptional('SELECT * FROM card_progress WHERE id = ?', [cardId])).toEqual(before)
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([{ id: 'cg' }])
    expect(await database.getAll('SELECT id FROM card_check_marks')).toEqual([{ id: 'mark' }])
    expect(await database.getOptional('SELECT wrong_repeat_count FROM study_day_pair_stats')).toEqual({ wrong_repeat_count: 1 })
  })

  it('recordReviewAnswer passes matchAttempt: a wrong pairing in Review keeps the game progress and counts a wrong day answer (Q-CL1)', async () => {
    await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'reset_to_new'")
    const cardId = await card('tree', 'box-2', 3)
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1','guess',1)")
    await database.execute("INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES ('cg', ?, ?, '1', '2026-01-01', '2026-01-01')", [OWNER, cardId])
    for (let tap = 0; tap < 2; tap += 1) {
      await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId, outcome: 'wrong', now: NOW, game: 'match', matchAttempt: true })
    }
    expect(await database.getOptional('SELECT box_id, attempt_count FROM card_progress WHERE id = ?', [cardId])).toEqual({ box_id: 'box-0', attempt_count: 2 })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([{ id: 'cg' }])
    expect(await database.getOptional('SELECT wrong_repeat_count FROM study_day_pair_stats')).toEqual({ wrong_repeat_count: 2 })
  })

  it('a retry for a card that is gone writes nothing', async () => {
    await recordReviewRetry(database, { ownerId: OWNER, deviceId: 'phone', cardId: 'no-such-card', now: NOW, correct: true })
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
  })

  it('sends a forgotten card back to Box 1 and counts it as wrong', async () => {
    const cardId = await card('tree', 'box-2', 3)
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId, outcome: 'wrong', now: NOW })
    expect(await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [cardId])).toEqual({
      box_id: 'box-1',
      attempt_count: 1,
      success_count: 0,
    })
    expect(await database.getOptional('SELECT right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')).toEqual({ right_repeat_count: 0, wrong_repeat_count: 1 })
  })

  describe('other modes (WBS 5.5)', () => {
    const stats = () => database.getOptional('SELECT right_count, wrong_count, right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')
    const ready = async (mode: 'repeat_intermediate' | 'check' | 'single_game') => {
      const opened = await openReviewSession(database, { ownerId: OWNER, scope: deckId, now: NOW, mode })
      return opened.kind === 'ready' ? opened.queue : opened.kind
    }

    it('early review asks every card being learned, due or not; Check asks the learned ones', async () => {
      const notDue = await card('fresh', 'box-1', 0)
      const due = await card('leaf', 'box-2', 3)
      const learned = await card('tree', 'box-100', 30)
      await card('new', 'box-0', 0)
      expect(await ready('repeat_intermediate')).toEqual([notDue, due])
      expect(await ready('check')).toEqual([learned])
    })

    it('Check keeps a remembered card learned and counts it as repeated', async () => {
      const learned = await card('tree', 'box-100', 30)
      await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId: learned, outcome: 'correct', now: NOW, mode: 'check' })
      expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [learned])).toEqual({ box_id: 'box-100' })
      expect(await stats()).toEqual({ right_count: 0, wrong_count: 0, right_repeat_count: 1, wrong_repeat_count: 0 })
      expect(await database.getAll('SELECT status FROM study_day_cards')).toEqual([{ status: 'repeated' }])
      expect(await ready('check')).toBe('nothingDue')
      await startReviewRound(database, deckId, 'check')
      expect(await ready('check')).toEqual([learned])
    })

    it('Single game follows the synced selection and counts in the learn counters', async () => {
      const fresh = await card('new', 'box-0', 0)
      const learning = await card('leaf', 'box-1', 0)
      const learned = await card('tree', 'box-100', 30)
      expect(await ready('single_game')).toEqual([learning, fresh])

      await savePreference(database, OWNER, 'game.single.selection_mode', 'simple')
      const opened = await openReviewSession(database, { ownerId: OWNER, scope: deckId, now: NOW, mode: 'single_game' })
      if (opened.kind !== 'ready') throw new Error(opened.kind)
      expect(opened.selection).toBe('simple')
      expect(opened.queue).toEqual([fresh, learning, learned])

      await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'phone', cardId: fresh, outcome: 'correct', now: NOW, mode: 'single_game', selection: 'simple' })
      expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [fresh])).toEqual({ box_id: 'box-100' })
      expect(await stats()).toEqual({ right_count: 1, wrong_count: 0, right_repeat_count: 0, wrong_repeat_count: 0 })
      expect(await database.getAll('SELECT status FROM study_day_cards')).toEqual([{ status: 'learned' }])
    })
  })
})

import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { CardProgressMissingError, forgetCardProgress, ReviewRepository } from './review-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000
const INTERVALS: Record<number, number> = { 0: 0, 1: DAY, 2: 2 * DAY, 3: 3 * DAY, 4: 7 * DAY, 5: 14 * DAY, 6: 30 * DAY, 7: 90 * DAY, 100: 0 }

describe('ReviewRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: ReviewRepository
  let ids: number
  const now = new Date('2026-11-10T12:00:00.000Z')
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY).toISOString()

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    repository = new ReviewRepository(database, () => `id-${++ids}`)
    for (const [position, interval] of Object.entries(INTERVALS)) {
      await database.execute(
        "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, 0, 'move_to_first_box', '2026-01-01')",
        [`box-${position}`, Number(position), interval],
      )
    }
  })

  async function card(cardId: string, box: number, lastAnsweredAt: string, options: { deck?: string; excluded?: boolean; created?: string } = {}) {
    await database.execute('INSERT INTO cards (id, deck_id, created_at) VALUES (?, ?, ?)', [cardId, options.deck ?? 'deck', options.created ?? cardId])
    await database.execute(
      'INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded, last_answered_at) VALUES (?, ?, 3, 2, ?, ?)',
      [cardId, `box-${box}`, options.excluded ? 1 : 0, lastAnsweredAt],
    )
  }
  const progress = (cardId: string) =>
    database.getOptional('SELECT box_id, attempt_count, success_count, last_answered_at FROM card_progress WHERE id = ?', [cardId])
  const marks = () => database.getAll<{ card_id: string }>("SELECT card_id FROM card_check_marks WHERE source = 'repeat' ORDER BY card_id")
  const answer = (cardId: string, outcome: 'correct' | 'wrong' | 'forgot') =>
    database.writeTransaction((transaction) => repository.recordAnswer(transaction, { ownerId: OWNER, cardId, outcome, now }))
  const order = { order: 'ascending' as const, shuffle: false }

  it('queues only due cards of the given decks, lowest box first', async () => {
    await card('due-3', 3, daysAgo(3))
    await card('due-1', 1, daysAgo(2))
    await card('not-yet', 2, daysAgo(1))
    await card('new', 0, daysAgo(30))
    await card('learned', 100, daysAgo(400))
    await card('excluded', 1, daysAgo(5), { excluded: true })
    await card('other-deck', 1, daysAgo(5), { deck: 'other' })
    expect(await repository.dueQueue(['deck'], now, order)).toEqual(['due-1', 'due-3'])
    expect(await repository.dueQueue(['deck', 'other'], now, { ...order, order: 'descending' })).toEqual(['due-3', 'due-1', 'other-deck'])
    expect(await repository.dueQueue([], now, order)).toEqual([])
  })

  it('moves a correct card up, counts it, marks it done for the round', async () => {
    await card('c', 3, daysAgo(3))
    const effect = await answer('c', 'correct')
    expect(effect.boxPosition).toBe(4)
    expect(await progress('c')).toEqual({ box_id: 'box-4', attempt_count: 4, success_count: 3, last_answered_at: now.toISOString() })
    expect(await marks()).toEqual([{ card_id: 'c' }])
    expect(await repository.dueQueue(['deck'], now, order)).toEqual([])
  })

  it('sends a wrong card back to Box 1 and clears its round mark', async () => {
    await card('c', 5, daysAgo(14))
    await database.execute("INSERT INTO card_check_marks (id, card_id, source) VALUES ('m', 'c', 'repeat')")
    await answer('c', 'wrong')
    expect(await progress('c')).toMatchObject({ box_id: 'box-1', attempt_count: 4, success_count: 2 })
    expect(await marks()).toEqual([])
  })

  describe('matchAttempt: a wrong pairing of Match in Review mode (Q-CL1)', () => {
    const pairWrong = (cardId: string, mode?: 'repeat' | 'repeat_intermediate' | 'check') =>
      database.writeTransaction((transaction) => repository.recordAnswer(transaction, { ownerId: OWNER, cardId, outcome: 'wrong', now, matchAttempt: true, ...(mode === undefined ? {} : { mode }) }))

    it('reset_to_new, two wrong pairings: Box 0, attempt +2, game progress and round mark stay', async () => {
      await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'reset_to_new'")
      await card('c', 4, daysAgo(7))
      await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', 'c', 1)")
      await database.execute("INSERT INTO card_check_marks (id, card_id, source) VALUES ('m', 'c', 'repeat')")
      await pairWrong('c')
      await pairWrong('c')
      expect(await progress('c')).toMatchObject({ box_id: 'box-0', attempt_count: 5, success_count: 2 })
      expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([{ id: 'g' }])
      expect(await marks()).toEqual([{ card_id: 'c' }])
    })

    it('move_to_previous_box, two wrong pairings: two boxes back', async () => {
      await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'move_to_previous_box'")
      await card('c', 4, daysAgo(7))
      await pairWrong('c')
      expect(await progress('c')).toMatchObject({ box_id: 'box-3', attempt_count: 4 })
      await pairWrong('c')
      expect(await progress('c')).toMatchObject({ box_id: 'box-2', attempt_count: 5 })
    })

    it('does not place a round mark by itself, and without the flag a wrong answer still clears progress and mark', async () => {
      await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'reset_to_new'")
      await card('c', 4, daysAgo(7))
      await pairWrong('c')
      expect(await marks()).toEqual([])
      await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', 'c', 1)")
      await answer('c', 'wrong')
      expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
    })

    it.each(['repeat_intermediate', 'check'] as const)('keeps all progress for wrong pairs in %s', async (mode) => {
      await card('c', 4, daysAgo(7))
      await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', 'c', 1)")
      await database.execute('INSERT INTO card_check_marks (id, card_id, source) VALUES (?, ?, ?)', ['m', 'c', mode])
      const before = await progress('c')
      const effect = await pairWrong('c', mode)
      expect(effect).toMatchObject({ boxPosition: 4, attemptCount: 3, successCount: 2, clearGameProgress: false, clearModeCheckMark: false })
      expect(await progress('c')).toEqual(before)
      expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([{ id: 'g' }])
      expect(await database.getAll('SELECT id FROM card_check_marks')).toEqual([{ id: 'm' }])
    })
  })

  it('"I forgot" resets to Box 0 and drops game progress', async () => {
    await card('c', 6, daysAgo(30))
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g', 'c', 1)")
    await answer('c', 'forgot')
    expect(await progress('c')).toMatchObject({ box_id: 'box-0', attempt_count: 4 })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
  })

  it('forgetCardProgress (New Learning Fill): Box 0, attempt +1, game progress deleted, no round mark, wrong_answer_action ignored', async () => {
    await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'nothing'")
    await card('c', 3, daysAgo(3))
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g1', 'c', 1), ('g2', 'c', 2)")
    await database.writeTransaction((transaction) => forgetCardProgress(transaction, { cardId: 'c', now }))
    expect(await progress('c')).toMatchObject({ box_id: 'box-0', attempt_count: 4, success_count: 2 })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
    expect(await marks()).toEqual([])
    await expect(database.writeTransaction((transaction) => forgetCardProgress(transaction, { cardId: 'missing', now }))).rejects.toBeInstanceOf(CardProgressMissingError)
  })

  it('forgetCardProgress writes the missing progress row of a card that exists: Box 0, one attempt', async () => {
    await database.execute("INSERT INTO cards (id, owner_id, deck_id) VALUES ('new', ?, 'd')", [OWNER])
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g1', 'new', 1)")
    await database.writeTransaction((transaction) => forgetCardProgress(transaction, { cardId: 'new', now }))
    expect(await database.getAll('SELECT id, owner_id, box_id, attempt_count, success_count, is_excluded FROM card_progress')).toEqual([{ id: 'new', owner_id: OWNER, box_id: 'box-0', attempt_count: 1, success_count: 0, is_excluded: 0 }])
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
  })

  it('follows the box action, and starts a new round by clearing marks', async () => {
    await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'move_to_previous_box'")
    await card('c', 4, daysAgo(7))
    await answer('c', 'wrong')
    expect(await progress('c')).toMatchObject({ box_id: 'box-3' })

    await card('d', 1, daysAgo(1))
    await answer('d', 'correct')
    expect(await marks()).toEqual([{ card_id: 'd' }])
    await repository.startNewRound(['deck'])
    expect(await marks()).toEqual([])
  })

  it('fails for a card without progress', async () => {
    await expect(answer('missing', 'correct')).rejects.toBeInstanceOf(CardProgressMissingError)
  })

  describe('other review modes', () => {
    const modeAnswer = (cardId: string, outcome: 'correct' | 'wrong', mode: 'repeat_intermediate' | 'check') =>
      database.writeTransaction((transaction) => repository.recordAnswer(transaction, { ownerId: OWNER, cardId, outcome, now, mode }))
    const modeMarks = (source: string) => database.getAll<{ card_id: string }>('SELECT card_id FROM card_check_marks WHERE source = ? ORDER BY card_id', [source])

    it('early review asks every learning card and never moves a correct one forward', async () => {
      await card('fresh', 2, daysAgo(1))
      await card('due', 1, daysAgo(2))
      await card('new', 0, daysAgo(9))
      await card('learned', 100, daysAgo(9))
      expect(await repository.queue('repeat_intermediate', ['deck'], now, order)).toEqual(['due', 'fresh'])

      await modeAnswer('fresh', 'correct', 'repeat_intermediate')
      expect(await progress('fresh')).toEqual({ box_id: 'box-2', attempt_count: 4, success_count: 3, last_answered_at: daysAgo(1) })
      expect(await modeMarks('repeat_intermediate')).toEqual([{ card_id: 'fresh' }])
      expect(await repository.queue('repeat_intermediate', ['deck'], now, order)).toEqual(['due'])

      await modeAnswer('due', 'wrong', 'repeat_intermediate')
      expect(await progress('due')).toMatchObject({ box_id: 'box-1', attempt_count: 4, last_answered_at: now.toISOString() })
    })

    it('check asks learned cards; correct keeps Box 100, wrong follows its action', async () => {
      await card('l1', 100, daysAgo(400))
      await card('l2', 100, daysAgo(400))
      await card('learning', 4, daysAgo(30))
      expect(await repository.queue('check', ['deck'], now, order)).toEqual(['l1', 'l2'])
      await modeAnswer('l1', 'correct', 'check')
      await modeAnswer('l2', 'wrong', 'check')
      expect(await progress('l1')).toMatchObject({ box_id: 'box-100', attempt_count: 4 })
      expect(await progress('l2')).toMatchObject({ box_id: 'box-1' })
      expect(await modeMarks('check')).toEqual([{ card_id: 'l1' }])
      await repository.startNewRound(['deck'], 'check')
      expect(await modeMarks('check')).toEqual([])
    })

    it('does not reorder a check set by the repeat order: learned cards are one bucket (UC-MCHK-BUILD-SET)', async () => {
      await card('l1', 100, daysAgo(400), { created: '2026-01-01' })
      await card('l2', 100, daysAgo(400), { created: '2026-01-02' })
      await card('l3', 100, daysAgo(400), { created: '2026-01-03' })
      const ascending = await repository.queue('check', ['deck'], now, order)
      const descending = await repository.queue('check', ['deck'], now, { ...order, order: 'descending' })
      expect(descending).toEqual(ascending)
      expect(descending).toEqual(['l1', 'l2', 'l3'])
    })

    it('rebuilds a session after a restart at the first card that is not marked yet (TC-WSEL-036)', async () => {
      await card('b1', 1, daysAgo(5), { created: '2026-01-01' })
      await card('b2', 2, daysAgo(5), { created: '2026-01-02' })
      await card('b3', 3, daysAgo(5), { created: '2026-01-03' })
      const first = await repository.dueQueue(['deck'], now, order)
      expect(first).toEqual(['b1', 'b2', 'b3'])
      await answer('b1', 'correct')
      await answer('b2', 'correct')
      const restarted = new ReviewRepository(database, () => `after-${++ids}`)
      expect(await restarted.dueQueue(['deck'], now, order)).toEqual(['b3'])
      expect(await restarted.dueQueue(['deck'], now, { ...order, order: 'descending' })).toEqual(['b3'])
    })

    it('keeps the marks of each mode separate', async () => {
      await card('c', 3, daysAgo(3))
      await answer('c', 'correct')
      expect(await repository.queue('repeat_intermediate', ['deck'], now, order)).toEqual(['c'])
    })
  })

  describe('single game', () => {
    it('leitner queues due, then learning, then new cards and sends a wrong new card to Box 1', async () => {
      await card('new', 0, daysAgo(1), { created: '1' })
      await card('learning', 3, daysAgo(1), { created: '2' })
      await card('due', 1, daysAgo(2), { created: '3' })
      await card('learned', 100, daysAgo(9), { created: '4' })
      expect(await repository.queue('single_game', ['deck'], now, order)).toEqual(['due', 'learning', 'new'])
      await database.writeTransaction((transaction) =>
        repository.recordAnswer(transaction, { ownerId: OWNER, cardId: 'new', outcome: 'wrong', now, mode: 'single_game', selection: 'leitner' }),
      )
      expect(await progress('new')).toMatchObject({ box_id: 'box-1' })
    })

    it('leitner leaves a card that is not due unchanged on a correct answer, only marking it (TC-SRS-023)', async () => {
      const answeredAt = daysAgo(1)
      await card('learning', 3, answeredAt)
      const before = await progress('learning')
      await database.writeTransaction((transaction) =>
        repository.recordAnswer(transaction, { ownerId: OWNER, cardId: 'learning', outcome: 'correct', now, mode: 'single_game', selection: 'leitner' }),
      )
      expect(await progress('learning')).toEqual(before)
      expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'single_game'")).toEqual([{ card_id: 'learning' }])
      expect(await repository.queue('single_game', ['deck'], now, order)).toEqual([])
    })

    it('blitz asks every card not learned yet, even when marked in this round (BR-MSMP-015)', async () => {
      await card('a', 2, daysAgo(1))
      await card('b', 0, daysAgo(1))
      await database.writeTransaction((transaction) =>
        repository.recordAnswer(transaction, { ownerId: OWNER, cardId: 'a', outcome: 'wrong', now, mode: 'single_game', selection: 'blitz' }),
      )
      expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'single_game'")).toEqual([{ card_id: 'a' }])
      expect(await repository.queue('single_game', ['deck'], now, { ...order, selection: 'blitz' })).toEqual(['b', 'a'])
      expect(await repository.queue('single_game', ['deck'], now, order)).toEqual(['b'])
    })

    it('simple sends a correct card straight to learned and marks it for the round', async () => {
      await card('a', 2, daysAgo(1))
      await database.writeTransaction((transaction) =>
        repository.recordAnswer(transaction, { ownerId: OWNER, cardId: 'a', outcome: 'correct', now, mode: 'single_game', selection: 'simple' }),
      )
      expect(await progress('a')).toMatchObject({ box_id: 'box-100' })
      expect(await repository.queue('single_game', ['deck'], now, { ...order, selection: 'simple' })).toEqual([])
    })
  })
})

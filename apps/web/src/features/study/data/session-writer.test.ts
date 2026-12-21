import { beforeEach, describe, expect, it, vi } from 'vitest'

import { configureLogging } from '@/shared/logging/logger'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { answerGuess, answerReview, forgetFill, moveReview, reviewPages } from '../domain/new-learning-session'

import { SessionWriter } from './session-writer'
import { StudySessionRepository } from './study-session-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DECK = '11111111-1111-4111-8111-111111111111'
const CARD_A = '33333333-3333-4333-8333-333333333331'
const CARD_B = '33333333-3333-4333-8333-333333333332'

describe('SessionWriter (local SQLite)', () => {
  let database: SqliteTestDatabase
  let repository: StudySessionRepository

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1)")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-1', 1, 86400000, 12, '2026-01-01')")
    for (const card of [CARD_A, CARD_B]) {
      await database.execute("INSERT INTO cards (id, deck_id) VALUES (?, ?)", [card, DECK])
      await database.execute("INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded) VALUES (?, 'box-0', 0, 0, 0)", [card])
    }
    repository = new StudySessionRepository(database)
  })

  const row = () => database.getOptional<{ status: string; revision: number; state: string }>('SELECT status, revision, state FROM study_sessions')

  it('saves each answer with its game pass, then completes the session', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['review'])
    const onError = vi.fn()
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, onError })

    const first = answerReview(session.state)
    await writer.saveAnswer({ state: first.state, passed: { cardId: CARD_A, step: 'review' }, finished: first.finished })
    expect(await row()).toMatchObject({ status: 'active', revision: 2 })
    expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_A])).toEqual({ box_id: 'box-1' })

    const second = answerReview(first.state)
    expect(second.finished).toBe(true)
    await writer.saveAnswer({ state: second.state, passed: { cardId: CARD_B, step: 'review' }, finished: true })
    expect(await row()).toMatchObject({ status: 'completed' })
    expect(await database.getAll('SELECT card_id FROM card_completed_games ORDER BY card_id')).toEqual([{ card_id: CARD_A }, { card_id: CARD_B }])
    expect(onError).not.toHaveBeenCalled()
  })

  it('writes no game pass and leaves the card in Box 0 after a wrong Learn answer (BR-SRS-010)', async () => {
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('3','guess',3)")
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['guess'])
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, onError: vi.fn() })

    const wrong = answerGuess(session.state, 'wrong', false)
    expect(wrong.passedCardId).toBeNull()
    await writer.saveAnswer({ state: wrong.state, passed: null, finished: wrong.finished })
    expect(await database.getAll('SELECT card_id FROM card_completed_games')).toEqual([])
    expect(await database.getOptional('SELECT box_id, attempt_count FROM card_progress WHERE id = ?', [CARD_A])).toEqual({ box_id: 'box-0', attempt_count: 0 })

    const second = answerGuess(wrong.state, 'correct', true)
    expect(second.passedCardId).toBe(CARD_A)
    await writer.saveAnswer({ state: second.state, passed: { cardId: CARD_A, step: 'guess' }, finished: second.finished })
    expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_A])).toEqual({ box_id: 'box-1' })
    const third = answerGuess(second.state, 'correct', false)
    await writer.saveAnswer({ state: third.state, passed: { cardId: CARD_B, step: 'guess' }, finished: third.finished })
    const replay = answerGuess(third.state, 'correct', false)
    expect(replay).toMatchObject({ passedCardId: CARD_A, finished: true })
    await writer.saveAnswer({ state: replay.state, passed: { cardId: CARD_A, step: 'guess' }, finished: replay.finished })
    expect(await database.getAll('SELECT card_id FROM card_completed_games ORDER BY card_id')).toEqual([{ card_id: CARD_A }, { card_id: CARD_B }])
  })

  it('coalesces in-progress answers into one save, written at flush', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_A], ['review'])
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, pendingDelayMs: 10_000, onError: vi.fn() })
    writer.savePending({ ...session.state, pending: { cardId: CARD_A, revealed: true } })
    writer.savePending({ ...session.state, pending: null })
    writer.savePending({ ...session.state, pending: { cardId: CARD_A, revealed: true } })
    expect(await row()).toMatchObject({ revision: 1 })
    await writer.flush()
    const saved = await row()
    expect(saved?.revision).toBe(2)
    expect(JSON.parse(saved?.state ?? '{}')).toMatchObject({ pending: { cardId: CARD_A, revealed: true } })
  })

  it('drops a waiting in-progress answer when an answer comes first, and reports failures without stopping', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['review'])
    const onError = vi.fn()
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, pendingDelayMs: 10_000, onError })
    writer.savePending({ ...session.state, pending: { cardId: CARD_A, revealed: true } })
    const answered = answerReview(session.state)
    await writer.saveAnswer({ state: answered.state, passed: null, finished: false })
    await writer.flush()
    expect(await row()).toMatchObject({ revision: 2 })

    await writer.saveAnswer({ state: { ...answered.state, position: 99 }, passed: null, finished: false })
    expect(onError).toHaveBeenCalledOnce()
    await writer.saveAnswer({ state: answered.state, passed: null, finished: false })
    expect(await row()).toMatchObject({ revision: 3 })
  })

  it('counts each answer in today\'s statistics of the deck\'s pair, with the card marked learning once started', async () => {
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('2','guess',2)")
    const session = await repository.start(OWNER, DECK, [CARD_A], ['guess'])
    const writer = new SessionWriter({
      repository,
      sessionId: session.id,
      ownerId: OWNER,
      dayStats: { deviceId: 'phone', firstLanguageId: 7, secondLanguageId: 3 },
      clock: () => new Date(2026, 10, 5, 9),
      onError: vi.fn(),
    })

    const wrong = answerGuess(session.state, 'wrong', false)
    await writer.saveAnswer({ state: wrong.state, passed: null, answer: wrong.answer, finished: wrong.finished })
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards')).toEqual([])

    const right = answerGuess(wrong.state, 'correct', true)
    expect(right.finished).toBe(false)
    await writer.saveAnswer({ state: right.state, passed: { cardId: CARD_A, step: 'guess' }, answer: right.answer, finished: false })
    const replay = answerGuess(right.state, 'correct', false)
    expect(replay.finished).toBe(true)
    await writer.saveAnswer({ state: replay.state, passed: { cardId: CARD_A, step: 'guess' }, answer: replay.answer, finished: true })

    expect(await database.getAll('SELECT day, device_id FROM study_days')).toEqual([{ day: '2026-11-05', device_id: 'phone' }])
    expect(
      await database.getAll('SELECT lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count FROM study_day_pair_stats'),
    ).toEqual([{ lower_language_id: 3, higher_language_id: 7, right_count: 2, wrong_count: 1, right_repeat_count: 0, wrong_repeat_count: 0 }])
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards')).toEqual([{ card_id: CARD_A, status: 'learning' }])
    expect(await row()).toMatchObject({ status: 'completed' })
  })

  it('Review counts a card by moving past it: game pass and `learning` day status in one transaction, no right/wrong count (AC-R5)', async () => {
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('2','match',2)")
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['review', 'match'])
    const writer = new SessionWriter({
      repository,
      sessionId: session.id,
      ownerId: OWNER,
      dayStats: { deviceId: 'phone', firstLanguageId: 7, secondLanguageId: 3 },
      clock: () => new Date(2026, 10, 5, 9),
      onError: vi.fn(),
    })
    const pages = reviewPages(session.state)

    const forward = moveReview(session.state, pages, 0, 1)
    await writer.saveAnswer({ state: forward.state, passed: { cardId: forward.passedCardId!, step: 'review' }, answer: forward.answer, finished: forward.finished })
    expect(await database.getAll('SELECT card_id FROM card_completed_games')).toEqual([{ card_id: CARD_A }])
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards')).toEqual([{ card_id: CARD_A, status: 'learning' }])
    expect(await database.getAll('SELECT right_count, wrong_count, right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')).toEqual([
      { right_count: 0, wrong_count: 0, right_repeat_count: 0, wrong_repeat_count: 0 },
    ])
    expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_A])).toEqual({ box_id: 'box-0' })

    const back = moveReview(forward.state, pages, 1, 0)
    await writer.saveAnswer({ state: back.state, passed: { cardId: back.passedCardId!, step: 'review' }, answer: back.answer, finished: false })
    const again = moveReview(back.state, pages, 0, 1)
    expect(again.passedCardId).toBeNull()
    await writer.saveAnswer({ state: again.state, passed: null, answer: null, finished: false })
    const end = moveReview(again.state, pages, 1, 2)
    expect(end.state.currentStep).toBe('match')
    await writer.saveAnswer({ state: end.state, passed: null, answer: null, finished: end.finished })
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards ORDER BY card_id')).toEqual([
      { card_id: CARD_A, status: 'learning' },
      { card_id: CARD_B, status: 'learning' },
    ])
    expect(await database.getAll('SELECT card_id FROM card_completed_games ORDER BY card_id')).toEqual([{ card_id: CARD_A }, { card_id: CARD_B }])
  })

  it('drops every write once the tab can no longer write (AC-M3), and logs it once', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['review'])
    let allowed = true
    const records: string[] = []
    const stop = configureLogging({ sink: (record) => records.push(record.message), threshold: 'info' })
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, canWrite: () => allowed, pendingDelayMs: 10_000, onError: vi.fn() })

    const first = answerReview(session.state)
    await writer.saveAnswer({ state: first.state, passed: { cardId: CARD_A, step: 'review' }, finished: false })
    expect(await row()).toMatchObject({ revision: 2 })

    allowed = false
    const second = answerReview(first.state)
    await writer.saveAnswer({ state: second.state, passed: { cardId: CARD_B, step: 'review' }, finished: true })
    writer.savePending({ ...first.state, pending: { cardId: CARD_B, revealed: true } })
    await writer.flush()
    stop()
    expect(await row()).toMatchObject({ status: 'active', revision: 2 })
    expect(await database.getAll('SELECT card_id FROM card_completed_games')).toEqual([{ card_id: CARD_A }])
    expect(records.filter((message) => message.includes('dropped'))).toHaveLength(1)
  })

  it('"I forgot this word" in Fill: Box 0, attempt +1, game progress deleted, no day statistics, snapshot moved on (AC-AU3g)', async () => {
    await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('5','fill',5)")
    await database.execute("UPDATE card_progress SET box_id = 'box-1', attempt_count = 2, success_count = 1 WHERE id = ?", [CARD_A])
    await database.execute("INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES ('g', ?, ?, '1', '2026-01-01', '2026-01-01')", [OWNER, CARD_A])
    const session = await repository.start(OWNER, DECK, [CARD_A, CARD_B], ['fill'])
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, dayStats: { deviceId: 'phone', firstLanguageId: 7, secondLanguageId: 3 }, clock: () => new Date(2026, 10, 5, 9), onError: vi.fn() })
    const forgot = forgetFill(session.state)
    await writer.saveAnswer({ state: forgot.state, passed: null, answer: forgot.answer, forgotten: forgot.forgotCardId, finished: forgot.finished })
    expect(await database.getOptional('SELECT box_id, attempt_count, success_count FROM card_progress WHERE id = ?', [CARD_A])).toEqual({ box_id: 'box-0', attempt_count: 3, success_count: 1 })
    expect(await database.getAll('SELECT card_id FROM card_completed_games')).toEqual([])
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
    expect(await database.getAll('SELECT id FROM study_day_cards')).toEqual([])
    expect(JSON.parse((await row())?.state ?? '{}')).toMatchObject({ position: 1, replayQueue: [] })
  })

  it('counts nothing without a day context', async () => {
    const session = await repository.start(OWNER, DECK, [CARD_A], ['review'])
    const writer = new SessionWriter({ repository, sessionId: session.id, ownerId: OWNER, onError: vi.fn() })
    await writer.saveAnswer({ state: session.state, passed: null, answer: { cardId: CARD_A, correct: true }, finished: false })
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
  })
})

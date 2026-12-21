import { beforeEach, describe, expect, it } from 'vitest'

import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { cards as progressCards } from '../../../../tests/study-progress'

import { discardSessionsOfDecks, readOpenRootSessionPairs, readResumableSession } from './resumable-session'
import { StudySessionRepository } from './study-session-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const CARD_A = '33333333-3333-4333-8333-333333333331'
const CARD_B = '33333333-3333-4333-8333-333333333332'

describe('readResumableSession (local SQLite)', () => {
  let database: SqliteTestDatabase
  let decks: DeckRepository
  let minute: number

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    decks = new DeckRepository(database)
    minute = 0
  })

  const deck = async (name: string) => (await decks.create(OWNER, { firstName: name, secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })).id
  const sessions = () => new StudySessionRepository(database, () => new Date(Date.UTC(2026, 10, 5, 8, minute++)))

  it('describes the open session of a deck: deck name, game and cards done', async () => {
    const deckId = await deck('Nature')
    const session = await sessions().start(OWNER, deckId, [CARD_A, CARD_B])
    await sessions().save(session.id, { ...session.state, position: 1 })
    expect(await readResumableSession(database, deckId)).toEqual({
      sessionId: session.id,
      deckId,
      languagePair: null,
      deckName: 'Nature',
      step: 'review',
      doneCards: 1,
      totalCards: 2,
      learningPercent: 0,
      cardId: CARD_B,
    })
  })

  it('P-Q01: a session at Fill with 2 of 5 cards learned reads learningPercent 88 (four games done + 2 of 5)', async () => {
    const deckId = await deck('Nature')
    const ids = progressCards(5)
    const session = await sessions().start(OWNER, deckId, ids)
    const atFill = { ...session.state, steps: ['review', 'match', 'guess', 'recall', 'fill'], currentStep: 'fill', position: 2, learned: [ids[0], ids[1]] }
    await sessions().save(session.id, atFill as unknown as typeof session.state)
    expect(await readResumableSession(database, deckId)).toMatchObject({ step: 'fill', learningPercent: 88 })
  })

  it('P-Q02: a session at Guess with nothing answered there reads learningPercent 40 (Review and Match done)', async () => {
    const deckId = await deck('Nature')
    const ids = progressCards(5)
    const session = await sessions().start(OWNER, deckId, ids)
    const atGuess = { ...session.state, currentStep: 'guess', position: 3, results: { review: Object.fromEntries(ids.map((id) => [id, 'correct'])), match: Object.fromEntries(ids.map((id) => [id, 'correct'])) } }
    await sessions().save(session.id, atGuess as unknown as typeof session.state)
    expect(await readResumableSession(database, deckId)).toMatchObject({ step: 'guess', learningPercent: 40 })
  })

  it('offers the newest session of any deck, skipping a deck that is gone, and nothing once completed', async () => {
    const older = await deck('Older')
    const newer = await deck('Newer')
    const first = await sessions().start(OWNER, older, [CARD_A])
    const second = await sessions().start(OWNER, newer, [CARD_B])
    expect(await readResumableSession(database, null)).toMatchObject({ deckName: 'Newer' })

    await decks.delete(newer)
    expect(await readResumableSession(database, null)).toMatchObject({ sessionId: first.id, deckName: 'Older' })
    expect(await readResumableSession(database, newer)).toBeNull()

    await sessions().complete(first.id, first.state)
    expect(await readResumableSession(database, older)).toBeNull()
    expect(second.id).not.toBe(first.id)
  })

  it('offers a session of the root too, apart from the deck sessions and from the root of another pair', async () => {
    const deckId = await deck('Nature')
    const pair = { firstLanguageId: 1, secondLanguageId: 2 }
    await sessions().start(OWNER, deckId, [CARD_A])
    const ofRoot = await sessions().start(OWNER, pair, [CARD_A, CARD_B])

    const expected = { sessionId: ofRoot.id, deckId: null, languagePair: pair, deckName: null, step: 'review', doneCards: 0, totalCards: 2, learningPercent: 0, cardId: CARD_A }
    expect(await readResumableSession(database, pair)).toEqual(expected)
    expect(await readResumableSession(database, null)).toEqual(expected)
    expect(await readResumableSession(database, { firstLanguageId: 2, secondLanguageId: 1 })).toBeNull()
    expect(await readResumableSession(database, deckId)).toMatchObject({ deckName: 'Nature' })

    expect(await discardSessionsOfDecks(database, [deckId])).toBe(1)
    expect(await readResumableSession(database, null)).toEqual(expected)
  })

  it('drops the unfinished sessions of the given decks only', async () => {
    const gone = await deck('Gone')
    const subGone = await deck('Sub of gone')
    const kept = await deck('Kept')
    const goneSession = await sessions().start(OWNER, gone, [CARD_A])
    await sessions().start(OWNER, subGone, [CARD_A])
    const keptSession = await sessions().start(OWNER, kept, [CARD_B])
    const done = await sessions().start(OWNER, gone, [CARD_A])
    await sessions().complete(done.id, done.state)

    expect(await discardSessionsOfDecks(database, [gone, subGone])).toBe(2)
    expect(await database.getAll('SELECT id FROM study_sessions ORDER BY id')).toEqual(
      [{ id: keptSession.id }, { id: done.id }].sort((a, b) => a.id.localeCompare(b.id)),
    )
    expect(goneSession.id).not.toBe(keptSession.id)
    expect(await discardSessionsOfDecks(database, [])).toBe(0)
  })

  it('lists distinct ordered language pairs of open root sessions, ignoring deck and completed sessions', async () => {
    const deckId = await deck('Nature')
    const enVi = { firstLanguageId: 1, secondLanguageId: 2 }
    const viEn = { firstLanguageId: 2, secondLanguageId: 1 }
    await sessions().start(OWNER, deckId, [CARD_A])
    const first = await sessions().start(OWNER, enVi, [CARD_A])
    await sessions().start(OWNER, enVi, [CARD_B])
    const reverse = await sessions().start(OWNER, viEn, [CARD_A])
    const done = await sessions().start(OWNER, { firstLanguageId: 1, secondLanguageId: 3 }, [CARD_A])
    await sessions().complete(done.id, done.state)

    expect(await readOpenRootSessionPairs(database)).toEqual([viEn, enVi])

    await sessions().discard(first.id)
    expect(await readOpenRootSessionPairs(database)).toEqual([viEn, enVi])

    await sessions().discard(reverse.id)
    expect(await readOpenRootSessionPairs(database)).toEqual([enVi])
  })
})

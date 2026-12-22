import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { useReviewSession } from './use-review-session'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DECK = '00000000-0000-4000-8000-00000000d001'
const stamp = '2026-01-01T00:00:00.000Z'

async function seed() {
  const database = new SqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)")
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    await database.execute(
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)",
      [`box-${index}`, OWNER, position, position === 0 || position === 100 ? 0 : 86_400_000 * position, index * 12, stamp, stamp],
    )
  }
  await database.execute("INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, 'Món ăn', '', 0, ?, ?)", [DECK, OWNER, stamp, stamp])
  const cards = [['c1', '비빔밥', 'cơm trộn'], ['c2', '김치', 'kim chi']] as const
  for (const [suffix, word, meaning] of cards) {
    const id = `00000000-0000-4000-8000-0000000000${suffix}`
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, OWNER, DECK, stamp, stamp])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${id}-1`, OWNER, id, word, stamp, stamp])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${id}-2`, OWNER, id, meaning, stamp, stamp])
    await database.execute(
      "INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, 'box-1', 1, 1, 0, '2026-01-01T03:00:00.000Z', ?, ?)",
      [id, OWNER, stamp, stamp],
    )
  }
  return database
}

describe('useReviewSession (S08 to S13, local SQLite)', () => {
  it('asks which game first, then plays Recall: a forgotten card is asked again, and the round ends with the counts (ST-C-REVIEW-PICK-GAME, -RUNNING, -COMPLETE)', async () => {
    const database = await seed()
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', null))
    await waitFor(() => expect(result.current.phase.kind).toBe('pick'))
    expect(result.current.queue).toHaveLength(2)
    expect(result.current.lastGame).toBe('recall')
    expect(result.current.wrongAnswerAction).toBe('move_to_first_box')

    act(() => result.current.pick('recall'))
    expect(result.current.phase.kind).toBe('running')
    const first = result.current.round!.current!
    act(() => result.current.answerRecall(false))
    act(() => result.current.answerRecall(true))
    expect(result.current.round!.current).toBe(first)
    act(() => result.current.answerRecall(true))
    await waitFor(() => expect(result.current.phase.kind).toBe('complete'))
    expect(result.current.boxPositions.get(first)).toBe(1)
    const second = result.current.queue.find((id) => id !== first)!
    expect(result.current.boxPositions.get(second)).toBe(2)
    expect(result.current.round!.firstOutcome).toMatchObject({ [first]: 'wrong' })

    await waitFor(async () => {
      const rows = await database.getAll<{ id: string; position: number }>('SELECT p.id, b.position FROM card_progress p JOIN srs_boxes b ON b.id = p.box_id ORDER BY p.id')
      expect(rows.find((row) => row.id === first)?.position).toBe(1)
      expect(rows.find((row) => row.id !== first)?.position).toBe(2)
    })
    const saved = await database.getAll<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'review.last_game'")
    expect(saved).toHaveLength(1)
  })

  it('starts the game the route names without asking (the "Ôn ngay" sheet)', async () => {
    const database = await seed()
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', 'match'))
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    expect(result.current.game).toBe('match')
    const [one, two] = result.current.queue
    act(() => result.current.pairMatch(one!, false))
    act(() => result.current.pairMatch(one!, true))
    act(() => result.current.pairMatch(two!, true))
    await waitFor(() => expect(result.current.phase.kind).toBe('complete'))
    expect(result.current.boxPositions.get(one!)).toBe(2)
    expect(result.current.boxPositions.get(two!)).toBe(2)
    expect(result.current.match!.scored).toEqual({ [one!]: 'wrong', [two!]: 'correct' })
  })

  it('forgets the question on screen after its right pick, not the next card, which stays the one asked (§1.4)', async () => {
    const database = await seed()
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', 'guess'))
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const shown = { cardId: result.current.round!.current!, serial: result.current.serial }
    act(() => result.current.pickGuess(true, false))
    const next = result.current.round!.current!
    act(() => result.current.forget('guess', shown))
    expect(result.current.round!.current).toBe(next)
    await waitFor(() => expect(result.current.boxPositions.get(shown.cardId)).toBe(0))
    expect(result.current.boxPositions.get(next)).toBe(1)
    expect(result.current.round!.firstOutcome).toEqual({ [shown.cardId]: 'correct' })
  })

  it('keeps the replay of a card forgotten during the hold when that same card is asked next', async () => {
    const database = await seed()
    await database.execute("DELETE FROM card_progress WHERE id LIKE '%c2'")
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', 'guess'))
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const shown = { cardId: result.current.round!.current!, serial: result.current.serial }
    act(() => result.current.pickGuess(false, false))
    act(() => result.current.pickGuess(true, true))
    act(() => result.current.forget('guess', shown))
    expect(result.current.round!.current).toBe(shown.cardId)
    expect(result.current.phase.kind).toBe('running')
  })

  it('"Tôi quên từ này" sends the card back to a new card and moves on; the box chip follows each answer (BR-SRS-018, U-1)', async () => {
    const database = await seed()
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', 'guess'))
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const first = result.current.round!.current!
    expect(result.current.boxPositions.get(first)).toBe(1)
    act(() => result.current.forget('guess', { cardId: first, serial: result.current.serial }))
    expect(result.current.round!.current).not.toBe(first)
    await waitFor(() => expect(result.current.boxPositions.get(first)).toBe(0))
    const second = result.current.round!.current!
    act(() => result.current.pickGuess(true, false))
    await waitFor(() => expect(result.current.boxPositions.get(second)).toBe(2))
  })

  it('asks about Kiểm tra the first time, with the learned box action, and remembers "Không hiện lại" (ST-C-REVIEW-CHECK-HINT)', async () => {
    const database = await seed()
    await database.execute("UPDATE card_progress SET box_id = 'box-8'")
    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'check', 'recall'))
    await waitFor(() => expect(result.current.checkHint).toEqual({ action: 'move_to_first_box' }))
    act(() => result.current.startCheck(true))
    expect(result.current.checkHint).toBeNull()
    await waitFor(async () => expect(await database.getAll("SELECT value FROM user_preferences WHERE key = 'game.check_hint_seen'")).toHaveLength(1))
  })

  it('reports nothing due (ST-C-REVIEW-EMPTY) and a missing deck (ST-C-REVIEW-NOT-FOUND)', async () => {
    const database = await seed()
    await database.execute("UPDATE card_progress SET last_answered_at = '2999-01-01T00:00:00.000Z'")
    const empty = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', null))
    await waitFor(() => expect(empty.result.current.phase.kind).toBe('nothing'))
    const missing = renderHook(() => useReviewSession(database, OWNER, '00000000-0000-4000-8000-00000000dfff', 'repeat', null))
    await waitFor(() => expect(missing.result.current.phase.kind).toBe('missing'))
  })

  it('waits for the last write to finish before entering complete so boxPositions and learned are ready on the first complete render', async () => {
    const database = await seed()
    await database.execute("UPDATE card_progress SET box_id = 'box-7'")
    let releaseLastWrite: (() => void) | null = null
    let holdWrites = false
    const originalWrite = database.writeTransaction.bind(database)
    database.writeTransaction = async (callback) => {
      if (holdWrites) {
        await new Promise<void>((resolve) => {
          releaseLastWrite = resolve
        })
      }
      return originalWrite(callback)
    }

    const { result } = renderHook(() => useReviewSession(database, OWNER, DECK, 'repeat', 'recall'))
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const first = result.current.round!.current!
    act(() => result.current.answerRecall(true))
    await waitFor(() => expect(result.current.boxPositions.get(first)).toBe(100))

    const second = result.current.round!.current!
    holdWrites = true
    act(() => result.current.answerRecall(true))
    await waitFor(() => expect(releaseLastWrite).not.toBeNull())
    expect(result.current.phase.kind).toBe('running')

    let seenBoxOnComplete: number | undefined
    let seenLearnedOnComplete: number | undefined
    act(() => releaseLastWrite!())
    await waitFor(() => {
      expect(result.current.phase.kind).toBe('complete')
      seenBoxOnComplete = result.current.boxPositions.get(second)
      seenLearnedOnComplete = result.current.learned
    })
    expect(seenBoxOnComplete).toBe(100)
    expect(seenLearnedOnComplete).toBe(2)
  })
})

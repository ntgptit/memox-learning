import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { currentCardOf } from '../domain/session-state'
import { FINISH_HOLD_MS, useLearnSession } from './use-learn-session'

const OWNER = '00000000-0000-4000-8000-00000000000a'
let ids = 0
const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`

async function seed() {
  ids = 100
  const database = new SqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)")
  await database.execute(
    "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-1', 1, 86400000, 12, '2026-01-01')",
  )
  const deck = await new DeckRepository(database, undefined, uuid).create(OWNER, { firstName: 'Món ăn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
  const cards = new CardRepository(database, undefined, uuid)
  const made = []
  for (const [first, second] of [['비빔밥', 'cơm trộn'], ['김치', 'kim chi']] as const) made.push(await cards.create(OWNER, { deckId: deck.id, first: { text: first }, second: { text: second } }))
  return { database, deckId: deck.id, cardIds: made.map((card) => card.id) }
}

describe('useLearnSession (S07, local SQLite)', () => {
  let world: Awaited<ReturnType<typeof seed>>
  beforeEach(async () => {
    world = await seed()
  })

  const render = () => renderHook(() => useLearnSession(world.database, OWNER, world.deckId))

  it('opens the deck at Review with its name, then shows the page the learner moves to (ST-C-LEARN-RUNNING)', async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    expect(result.current.deckName).toBe('Món ăn')
    expect(result.current.state?.currentStep).toBe('review')
    expect(result.current.review).toEqual({ pages: result.current.state?.queue, page: 0 })
    act(() => result.current.moveReview(1))
    expect(result.current.review?.page).toBe(1)
  })

  it('plays the whole window through the five games, writes Box 1 and ends on the complete phase (ST-C-LEARN-COMPLETE)', { timeout: 20_000 }, async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const answerCurrent = () => {
      const state = result.current.state!
      const cardId = currentCardOf(state)!
      if (state.currentStep === 'review') result.current.moveReview(1)
      else if (state.currentStep === 'match') result.current.pairMatch(state.queue.find((id) => state.results.match?.[id] !== 'correct')!, true)
      else if (state.currentStep === 'guess') result.current.pickGuess(true, false)
      else if (state.currentStep === 'recall') result.current.answerRecall(true)
      else result.current.resolveFill('typed_correct')
      return cardId
    }
    for (let guard = 0; guard < 20 && !result.current.finishing && result.current.phase.kind === 'running'; guard += 1) act(() => void answerCurrent())
    expect(result.current.finishing).toBe(true)
    await waitFor(() => expect(result.current.phase).toMatchObject({ kind: 'complete', learned: 2 }), { timeout: 3_000 })
    await act(() => result.current.flush())
    const boxes = await world.database.getAll<{ box_id: string }>('SELECT box_id FROM card_progress ORDER BY id')
    expect(boxes.map((row) => row.box_id)).toEqual(['box-1', 'box-1'])
  })

  it('takes no answer after the last one, keeps the last question as it was and reports no failed save (§2.5)', async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const answerCurrent = () => {
      const state = result.current.state!
      if (state.currentStep === 'review') result.current.moveReview(1)
      else if (state.currentStep === 'match') result.current.pairMatch(state.queue.find((id) => state.results.match?.[id] !== 'correct')!, true)
      else if (state.currentStep === 'guess') result.current.pickGuess(true, false)
      else if (state.currentStep === 'recall') result.current.answerRecall(true)
      else result.current.resolveFill('typed_correct')
    }
    let serial = result.current.serial
    for (let guard = 0; guard < 20 && !result.current.finishing; guard += 1) {
      serial = result.current.serial
      act(answerCurrent)
    }
    expect(result.current.finishing).toBe(true)
    expect(result.current.serial).toBe(serial)
    const finished = result.current.state
    act(() => {
      result.current.resolveFill('typed_correct')
      result.current.forgetFill()
    })
    expect(result.current.state).toBe(finished)
    await waitFor(() => expect(result.current.phase).toMatchObject({ kind: 'complete', learned: 2 }), { timeout: 3_000 })
    await act(() => result.current.flush())
    expect(result.current.saveFailed).toBe(false)
    expect(await world.database.getAll('SELECT attempt_count FROM card_progress')).toEqual([{ attempt_count: 1 }, { attempt_count: 1 }])
  })

  it.each([
    ['played from the start without a slip', { wrongPair: false, reopened: false }, true],
    ['with one wrong pair', { wrongPair: true, reopened: false }, false],
    ['resumed, so its earlier slips are unknown', { wrongPair: false, reopened: true }, false],
  ] as const)('calls a window clean only when it knows: %s', { timeout: 20_000 }, async (_name, { wrongPair, reopened }, clean) => {
    let { result, unmount } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    act(() => result.current.moveReview(1))
    if (reopened) {
      await act(() => result.current.flush())
      unmount()
      ;({ result, unmount } = renderHook(() => useLearnSession(world.database, OWNER, world.deckId, { resumeChoice: 'continue' })))
      await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    }
    const answer = () => {
      const state = result.current.state!
      if (state.currentStep === 'review') result.current.moveReview(1)
      else if (state.currentStep === 'match') result.current.pairMatch(state.queue.find((id) => state.results.match?.[id] !== 'correct')!, true)
      else if (state.currentStep === 'guess') result.current.pickGuess(true, false)
      else if (state.currentStep === 'recall') result.current.answerRecall(true)
      else result.current.resolveFill('typed_correct')
    }
    while (result.current.state?.currentStep === 'review') act(answer)
    if (wrongPair) act(() => result.current.pairMatch(result.current.state!.queue[0]!, false))
    for (let left = 20; left > 0 && !result.current.finishing; left -= 1) act(answer)
    await waitFor(() => expect(result.current.phase).toMatchObject({ kind: 'complete', learned: 2, clean }), { timeout: 3_000 })
    unmount()
  })

  it('waits for the final transaction and hold before completing with Box 1 persisted', async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    for (let guard = 0; guard < 20; guard += 1) {
      const state = result.current.state!
      if (state.currentStep === 'fill' && state.position === state.queue.length - 1) break
      act(() => {
        if (state.currentStep === 'review') result.current.moveReview(1)
        else if (state.currentStep === 'match') result.current.pairMatch(state.queue.find((id) => state.results.match?.[id] !== 'correct')!, true)
        else if (state.currentStep === 'guess') result.current.pickGuess(true, false)
        else if (state.currentStep === 'recall') result.current.answerRecall(true)
        else result.current.resolveFill('typed_correct')
      })
    }
    expect(result.current.state?.currentStep).toBe('fill')
    expect(result.current.state?.position).toBe(result.current.state!.queue.length - 1)
    await act(() => result.current.flush())
    const lastCard = currentCardOf(result.current.state!)!
    const originalWrite = world.database.writeTransaction.bind(world.database)
    let release: (() => void) | null = null
    let hold = true
    world.database.writeTransaction = async (callback) => {
      if (hold) {
        hold = false
        await new Promise<void>((resolve) => { release = resolve })
      }
      return originalWrite(callback)
    }
    vi.useFakeTimers()
    try {
      act(() => result.current.resolveFill('typed_correct'))
      await act(async () => { await Promise.resolve() })
      expect(release).not.toBeNull()
      await act(async () => { await vi.advanceTimersByTimeAsync(FINISH_HOLD_MS + 1) })
      expect(result.current.phase.kind).toBe('running')
      expect(result.current.finishing).toBe(true)
      expect(await world.database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [lastCard])).toEqual({ box_id: 'box-0' })
      await act(async () => { release!(); await result.current.flush() })
      expect(result.current.phase.kind).toBe('complete')
      expect(result.current.finishing).toBe(false)
      expect(await world.database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [lastCard])).toEqual({ box_id: 'box-1' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a wrong Fill on screen and puts the card in the replay queue (BR-TYPE-013)', async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    for (let guard = 0; guard < 12 && result.current.state?.currentStep !== 'fill'; guard += 1) {
      act(() => {
        const state = result.current.state!
        if (state.currentStep === 'review') result.current.moveReview(1)
        else if (state.currentStep === 'match') result.current.pairMatch(state.queue.find((id) => state.results.match?.[id] !== 'correct')!, true)
        else if (state.currentStep === 'guess') result.current.pickGuess(true, false)
        else result.current.answerRecall(true)
      })
    }
    const before = result.current.state!
    const serial = result.current.serial
    act(() => result.current.resolveFill('typed_wrong_then_retry'))
    expect(currentCardOf(result.current.state!)).toBe(currentCardOf(before))
    expect(result.current.state?.replayQueue).toEqual([currentCardOf(before)])
    expect(result.current.serial).toBe(serial)
  })

  it('asks before resuming an unfinished session, and "Bắt đầu lại" drops it for a new window (SCR-C-SESSION-RESUME)', async () => {
    const first = render()
    await waitFor(() => expect(first.result.current.phase).toEqual({ kind: 'running', resumed: false }))
    act(() => first.result.current.moveReview(1))
    await act(() => first.result.current.flush())
    first.unmount()

    const again = render()
    await waitFor(() => expect(again.result.current.phase).toEqual({ kind: 'running', resumed: true }))
    act(() => again.result.current.restart())
    await waitFor(() => expect(again.result.current.phase).toEqual({ kind: 'running', resumed: false }))
    expect(again.result.current.state?.results.review ?? {}).toEqual({})
  })

  it('takes the choice made on the deck page without asking again (SCR-C-SESSION-RESUME, one question per way in)', async () => {
    const first = render()
    await waitFor(() => expect(first.result.current.phase).toEqual({ kind: 'running', resumed: false }))
    act(() => first.result.current.moveReview(1))
    await act(() => first.result.current.flush())
    const saved = first.result.current.state?.results.review ?? {}
    first.unmount()

    const continued = renderHook(() => useLearnSession(world.database, OWNER, world.deckId, { resumeChoice: 'continue' }))
    await waitFor(() => expect(continued.result.current.phase).toEqual({ kind: 'running', resumed: false }))
    expect(continued.result.current.state?.results.review).toEqual(saved)
    await act(() => continued.result.current.flush())
    continued.unmount()

    const restarted = renderHook(() => useLearnSession(world.database, OWNER, world.deckId, { resumeChoice: 'restart' }))
    await waitFor(() => expect(restarted.result.current.phase).toEqual({ kind: 'running', resumed: false }))
    await waitFor(() => expect(restarted.result.current.state?.results.review ?? {}).toEqual({}))
  })

  it('shows an edited card at once and counts the Review page on show (BR-REVW-010)', async () => {
    const { result } = render()
    await waitFor(() => expect(result.current.phase.kind).toBe('running'))
    const cardId = result.current.review!.pages[0]!
    const card = result.current.cards.get(cardId)!
    act(() => result.current.updateCard({ ...card, front: { ...card.front, text: '비빔밥!' } }))
    expect(result.current.cards.get(cardId)?.front.text).toBe('비빔밥!')
    expect(result.current.state?.results.review).toEqual({ [cardId]: 'correct' })
  })

  it('reports a missing deck (ST-C-LEARN-NOT-FOUND) and a deck with no new card (ST-C-LEARN-EMPTY)', async () => {
    const gone = uuid()
    const missing = renderHook(() => useLearnSession(world.database, OWNER, gone))
    await waitFor(() => expect(missing.result.current.phase.kind).toBe('missing'))
    await world.database.execute("UPDATE card_progress SET box_id = 'box-1'")
    const empty = render()
    await waitFor(() => expect(empty.result.current.phase).toEqual({ kind: 'nothing', deckName: 'Món ăn' }))
  })
})

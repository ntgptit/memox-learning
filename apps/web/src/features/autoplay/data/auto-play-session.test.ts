import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { FIRST_BATCH_SIZE, LATER_BATCH_SIZE, loadRemainingCards, openAutoPlay } from './auto-play-session'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('openAutoPlay and loadRemainingCards (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let deckId: string
  let tick: number

  beforeEach(async () => {
    tick = 0
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
    await database.execute('INSERT INTO study_settings (id, shuffle_cards, window_size) VALUES (?, 0, 5)', [OWNER])
    deckId = (await new DeckRepository(database).create(OWNER, { firstName: 'Big', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })).id
  })

  const addCards = async (count: number) => {
    const cards = new CardRepository(database, () => new Date(Date.UTC(2026, 10, 10, 12, 0, 0, (tick += 1))))
    for (let index = 0; index < count; index += 1) await cards.create(OWNER, { deckId, first: { text: `w${index}` }, second: { text: `n${index}` } })
  }

  it('reads only the first batch before the show, and the ids of the rest in play order', async () => {
    await addCards(FIRST_BATCH_SIZE + 5)
    const opened = await openAutoPlay(database, { ownerId: OWNER, deckId })
    if (opened.kind !== 'ready') throw new Error('expected a ready show')
    expect(opened.cards).toHaveLength(FIRST_BATCH_SIZE)
    expect(opened.cards[0]?.front.text).toBe('w0')
    expect(opened.remainingIds).toHaveLength(5)

    const later: string[] = []
    await loadRemainingCards(database, opened.remainingIds, (batch) => later.push(...batch.map((card) => card.front.text)), new AbortController().signal)
    expect(later).toEqual(['w100', 'w101', 'w102', 'w103', 'w104'])
  })

  it('has nothing left to read for a small deck, and says so for an empty one', async () => {
    const empty = await openAutoPlay(database, { ownerId: OWNER, deckId })
    expect(empty.kind).toBe('empty')
    await addCards(3)
    const opened = await openAutoPlay(database, { ownerId: OWNER, deckId })
    expect(opened).toMatchObject({ kind: 'ready', remainingIds: [] })
  })

  it('reads in batches, hands each over in order, and stops when aborted', async () => {
    const ids = Array.from({ length: LATER_BATCH_SIZE + 10 }, (_, index) => `missing-${index}`)
    const batches: number[] = []
    await loadRemainingCards(database, ids, (batch) => batches.push(batch.length), new AbortController().signal)
    expect(batches).toEqual([0, 0])

    const controller = new AbortController()
    controller.abort()
    const seen: number[] = []
    await loadRemainingCards(database, ids, (batch) => seen.push(batch.length), controller.signal)
    expect(seen).toEqual([])
  })

  describe('played marks (Q-CL3)', () => {
    const texts = (opened: Awaited<ReturnType<typeof openAutoPlay>>) => (opened.kind === 'ready' ? opened.cards.map((card) => card.front.text) : [])
    const ready = async () => {
      const opened = await openAutoPlay(database, { ownerId: OWNER, deckId })
      if (opened.kind !== 'ready') throw new Error('expected a ready show')
      return opened
    }
    const marked = () => database.getAll<{ card_id: string }>("SELECT card_id FROM card_check_marks WHERE source = 'auto_play'")

    it('a first play starts at the first card, with nothing marked', async () => {
      await addCards(4)
      const opened = await ready()
      expect(opened.startIndex).toBe(0)
      expect(texts(opened)).toEqual(['w0', 'w1', 'w2', 'w3'])
      expect(await marked()).toEqual([])
    })

    it('marks a card when it is shown, once, and reopens at the first card not played: the played ones come first', async () => {
      await addCards(5)
      const first = await ready()
      for (const card of first.cards.slice(0, 2)) {
        await first.markPlayed(card.cardId)
        await first.markPlayed(card.cardId)
      }
      expect(await marked()).toHaveLength(2)
      const again = await ready()
      expect(again.startIndex).toBe(2)
      expect(texts(again)).toEqual(['w0', 'w1', 'w2', 'w3', 'w4'])
      await again.markPlayed(again.cards[2]!.cardId)
      expect((await ready()).startIndex).toBe(3)
    })

    it('puts the played cards before the others even when they were not the first ones', async () => {
      await addCards(4)
      const first = await ready()
      await first.markPlayed(first.cards[2]!.cardId)
      const again = await ready()
      expect(texts(again)).toEqual(['w2', 'w0', 'w1', 'w3'])
      expect(again.startIndex).toBe(1)
    })

    it('every card played (the last play stopped on the last card): opens as all played, marks left, until clearPlayed', async () => {
      await addCards(3)
      const first = await ready()
      expect(first.allPlayed).toBe(false)
      for (const card of first.cards) await first.markPlayed(card.cardId)
      const again = await ready()
      expect(again).toMatchObject({ allPlayed: true, startIndex: 3 })
      expect(await marked()).toHaveLength(3)
      await again.clearPlayed()
      expect(await marked()).toEqual([])
      expect(await ready()).toMatchObject({ allPlayed: false, startIndex: 0 })
    })

    it('clearPlayed after a partial play removes the marks of the show', async () => {
      await addCards(3)
      const opened = await ready()
      await opened.markPlayed(opened.cards[0]!.cardId)
      await opened.clearPlayed()
      expect(await marked()).toEqual([])
    })

    it('with shuffle the played cards still come first and the start is the number of played cards', async () => {
      await addCards(6)
      await database.execute('UPDATE study_settings SET shuffle_cards = 1')
      const first = await openAutoPlay(database, { ownerId: OWNER, deckId, random: () => 0.3 })
      if (first.kind !== 'ready') throw new Error('expected a ready show')
      const playedIds = first.cards.slice(0, 2).map((card) => card.cardId)
      for (const id of playedIds) await first.markPlayed(id)
      const again = await openAutoPlay(database, { ownerId: OWNER, deckId, random: () => 0.7 })
      if (again.kind !== 'ready') throw new Error('expected a ready show')
      expect(again.startIndex).toBe(2)
      expect(new Set(again.cards.slice(0, 2).map((card) => card.cardId))).toEqual(new Set(playedIds))
    })

    it('counts only the cards of the show: an excluded card, a card of another deck and another source do not change it', async () => {
      await addCards(3)
      const opened = await ready()
      await database.execute('UPDATE card_progress SET is_excluded = 1 WHERE id = ?', [opened.cards[0]!.cardId])
      await database.execute("INSERT INTO card_check_marks (id, owner_id, card_id, source, created_at, updated_at) VALUES ('m1', ?, ?, 'repeat', '2026-01-01', '2026-01-01')", [OWNER, opened.cards[1]!.cardId])
      const again = await ready()
      expect(texts(again)).toEqual(['w1', 'w2'])
      expect(again.startIndex).toBe(0)
      await again.markPlayed(again.cards[0]!.cardId)
      await again.clearPlayed()
      expect(await database.getAll("SELECT id FROM card_check_marks WHERE source = 'repeat'")).toEqual([{ id: 'm1' }])
    })
  })
})

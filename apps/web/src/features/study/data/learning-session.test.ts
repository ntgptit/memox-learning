import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { openLearningSession } from './learning-session'
import { StudySessionRepository } from './study-session-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
let ids = 0
const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`

describe('openLearningSession (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let deckId: string

  beforeEach(async () => {
    ids = 100
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute(
      "INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('4', 'ar', 'Arabic', 'rtl')",
    )
    await database.execute(
      "INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)",
    )
    await database.execute(
      "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-1', 1, 86400000, 12, '2026-01-01')",
    )
    deckId = (await new DeckRepository(database, undefined, uuid).create(OWNER, { firstName: 'Basics', secondName: '', firstLanguageId: 1, secondLanguageId: 4, parentId: null })).id
  })

  const cards = () => new CardRepository(database, undefined, uuid)
  const addCard = (first: string, second: string, inDeck = deckId) => cards().create(OWNER, { deckId: inDeck, first: { text: first }, second: { text: second } })
  const open = () => openLearningSession(database, { ownerId: OWNER, scope: deckId, random: () => 0 })

  it('reports a missing deck and a deck with nothing to learn', async () => {
    expect(await openLearningSession(database, { ownerId: OWNER, scope: uuid() })).toEqual({ kind: 'deckMissing' })
    expect(await open()).toMatchObject({ kind: 'nothingToLearn' })
  })

  it('leaves the cards of a hidden sub-deck out, and takes them again once it is shown (BR-CAT-03)', async () => {
    const decks = new DeckRepository(database, undefined, uuid)
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 4, parentId: deckId }
    const shown = await decks.create(OWNER, { ...base, firstName: 'Shown' })
    const hidden = await decks.create(OWNER, { ...base, firstName: 'Hidden' })
    const deeper = await decks.create(OWNER, { ...base, parentId: hidden.id, firstName: 'Deeper' })
    const sun = await addCard('sun', 'شمس', shown.id)
    await addCard('moon', 'قمر', deeper.id)
    await decks.setHidden(hidden.id, true)

    const opened = await open()
    if (opened.kind !== 'ready') throw new Error(opened.kind)
    expect(opened.session.state.queue).toEqual([sun.id])

    await new StudySessionRepository(database).discard(opened.session.id)
    const playedHidden = await openLearningSession(database, { ownerId: OWNER, scope: hidden.id, random: () => 0 })
    expect(playedHidden).toMatchObject({ kind: 'ready' })

    await new StudySessionRepository(database).discard((playedHidden as { session: { id: string } }).session.id)
    await decks.setHidden(hidden.id, false)
    const again = await open()
    if (again.kind !== 'ready') throw new Error(again.kind)
    expect(again.session.state.queue).toHaveLength(2)
  })

  it('starts a window of Box 0 cards from the deck and its sub-decks, skipping excluded and learning cards', async () => {
    const decks = new DeckRepository(database, undefined, uuid)
    const base = { secondName: '', firstLanguageId: 1, secondLanguageId: 4, parentId: deckId }
    const own = await decks.create(OWNER, { ...base, firstName: 'Own' })
    const dog = await addCard('dog', 'كلب', own.id)
    const excluded = await addCard('cat', 'قطة', own.id)
    const learning = await addCard('road', 'طريق', own.id)
    await database.execute('UPDATE card_progress SET is_excluded = 1 WHERE id = ?', [excluded.id])
    await database.execute("UPDATE card_progress SET box_id = 'box-1' WHERE id = ?", [learning.id])
    const sub = await decks.create(OWNER, { ...base, firstName: 'Sub' })
    const sun = await addCard('sun', 'شمس', sub.id)

    const opened = await open()
    if (opened.kind !== 'ready') throw new Error(opened.kind)
    expect(opened.resumed).toBe(false)
    expect([...opened.session.state.queue].sort()).toEqual([dog.id, sun.id].sort())
    expect(opened.session.state.steps).toEqual(['review', 'match', 'guess', 'recall', 'fill'])
    expect(opened.cards.get(dog.id)).toMatchObject({
      front: { text: 'dog', lang: 'en', dir: 'ltr', languageLabel: 'EN' },
      back: { text: 'كلب', lang: 'ar', dir: 'rtl', languageLabel: 'AR' },
    })
  })

  it('puts cards that already passed games first and uses only the enabled games', async () => {
    for (let index = 0; index < 6; index += 1) await addCard(`w${index}`, `k${index}`)
    const started = await addCard('started', 'بدأ')
    await database.execute("INSERT INTO card_completed_games (id, card_id, game_id) VALUES ('g1', ?, 1), ('g2', ?, 2)", [started.id, started.id])
    await database.execute("INSERT INTO study_game_settings (id, game_id, is_enabled) VALUES ('s5', 5, 0)")

    const opened = await open()
    if (opened.kind !== 'ready') throw new Error(opened.kind)
    expect(opened.session.state.queue).toHaveLength(5)
    expect(opened.session.state.queue[0]).toBe(started.id)
    expect(opened.session.state.steps).toEqual(['review', 'match', 'guess', 'recall'])
  })

  it('resumes the open session of the deck, and replaces one that lost a card', async () => {
    const dog = await addCard('dog', 'كلب')
    await addCard('cat', 'قطة')
    const first = await open()
    if (first.kind !== 'ready') throw new Error(first.kind)

    const again = await open()
    expect(again).toMatchObject({ kind: 'ready', resumed: true, session: { id: first.session.id } })

    await cards().delete(dog.id)
    const replaced = await open()
    if (replaced.kind !== 'ready') throw new Error(replaced.kind)
    expect(replaced.resumed).toBe(false)
    expect(replaced.session.id).not.toBe(first.session.id)
    expect(replaced.session.state.queue).not.toContain(dog.id)
    expect(await database.getAll('SELECT id FROM study_sessions')).toHaveLength(1)
  })

  describe('from the root of the deck tree', () => {
    const PAIR = { firstLanguageId: 1, secondLanguageId: 4 }
    const openRoot = (pair = PAIR) => openLearningSession(database, { ownerId: OWNER, scope: pair, random: () => 0 })
    const decks = () => new DeckRepository(database, undefined, uuid)
    const root = (firstName: string, firstLanguageId = 1, secondLanguageId = 4) => decks().create(OWNER, { firstName, secondName: '', firstLanguageId, secondLanguageId, parentId: null })

    it('takes the new cards of every root deck of the pair with their sub-decks, and counts in the pair', async () => {
      const dog = await addCard('dog', 'كلب')
      const other = await root('Other')
      const sub = await decks().create(OWNER, { firstName: 'Sub', secondName: '', firstLanguageId: 1, secondLanguageId: 4, parentId: other.id })
      const sun = await addCard('sun', 'شمس', sub.id)

      const opened = await openRoot()
      if (opened.kind !== 'ready') throw new Error(opened.kind)
      expect(opened.languages).toEqual(PAIR)
      expect([...opened.session.state.queue].sort()).toEqual([dog.id, sun.id].sort())
      expect(opened.session.state).toMatchObject({ deckId: null, languagePair: PAIR })
    })

    it('leaves out the root decks of another pair, hidden root decks and hidden branches', async () => {
      const dog = await addCard('dog', 'كلب')
      const reversed = await root('Reversed', 4, 1)
      await addCard('قمر', 'moon', reversed.id)
      const hiddenRoot = await root('Hidden root')
      await addCard('sea', 'بحر', hiddenRoot.id)
      await decks().setHidden(hiddenRoot.id, true)
      const parent = await root('Parent')
      const hiddenSub = await decks().create(OWNER, { firstName: 'Hidden sub', secondName: '', firstLanguageId: 1, secondLanguageId: 4, parentId: parent.id })
      await addCard('sky', 'سماء', hiddenSub.id)
      await decks().setHidden(hiddenSub.id, true)

      const opened = await openRoot()
      if (opened.kind !== 'ready') throw new Error(opened.kind)
      expect(opened.session.state.queue).toEqual([dog.id])
    })

    it('keeps its own open session: apart from a deck session and from the root of another pair', async () => {
      await addCard('dog', 'كلب')
      const reversed = await root('Reversed', 4, 1)
      await addCard('قمر', 'moon', reversed.id)
      const ofDeck = await open()
      const ofRoot = await openRoot()
      const ofOtherRoot = await openRoot({ firstLanguageId: 4, secondLanguageId: 1 })
      if (ofDeck.kind !== 'ready' || ofRoot.kind !== 'ready' || ofOtherRoot.kind !== 'ready') throw new Error('not ready')
      expect(new Set([ofDeck.session.id, ofRoot.session.id, ofOtherRoot.session.id]).size).toBe(3)

      expect(await openRoot()).toMatchObject({ kind: 'ready', resumed: true, session: { id: ofRoot.session.id } })
      expect(await open()).toMatchObject({ kind: 'ready', resumed: true, session: { id: ofDeck.session.id } })
    })

    it('has nothing to learn in a pair without a root deck, and names no deck', async () => {
      expect(await openRoot({ firstLanguageId: 4, secondLanguageId: 4 })).toEqual({ kind: 'nothingToLearn', deck: null })
    })
  })
})

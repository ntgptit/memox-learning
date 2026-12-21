import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readDeckDetail } from './deck-detail-reader'
import { readDeckList } from './deck-list-reader'
import { selectSubtreeCardIds } from './deck-statements'
import { DeckCycleError, DeckHasCardsError, DeckLanguagesLockedError, DeckNotFoundError, DeckRepository, InvalidDeckError, UnknownLanguageError } from './deck-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000

describe('DeckRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: DeckRepository
  let ids: number
  const now = new Date('2026-11-10T12:00:00.000Z')

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    ids = 0
    repository = new DeckRepository(database, () => now, () => `deck-${++ids}`)
  })

  const draft = { firstName: 'IELTS Verbs', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null }

  async function addCard(cardId: string, deckId: string, boxPosition: number, lastAnsweredAt: string, excluded = false) {
    const boxId = `box-${boxPosition}`
    await database.execute(
      'INSERT OR IGNORE INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES (?, ?, ?, ?)',
      [boxId, boxPosition, boxPosition >= 1 && boxPosition <= 7 ? DAY : 0, boxPosition === 100 ? 100 : boxPosition * 12],
    )
    await database.execute('INSERT INTO cards (id, deck_id, created_at) VALUES (?, ?, ?)', [cardId, deckId, lastAnsweredAt])
    await database.execute('INSERT INTO card_progress (id, box_id, is_excluded, last_answered_at) VALUES (?, ?, ?, ?)', [
      cardId,
      boxId,
      excluded ? 1 : 0,
      lastAnsweredAt,
    ])
    await database.execute("INSERT INTO card_sides (id, card_id, side, text) VALUES (?, ?, 'first', 'x')", [`${cardId}-s1`, cardId])
  }

  it('creates a deck with trimmed names and reads it back', async () => {
    const deck = await repository.create(OWNER, { ...draft, firstName: '  IELTS Verbs  ', note: ' ' })
    expect(deck).toMatchObject({ id: 'deck-1', firstName: 'IELTS Verbs', note: null, isHidden: false })
    expect(await repository.getById('deck-1')).toMatchObject({ firstName: 'IELTS Verbs', firstLanguageId: 1, secondLanguageId: 2 })
  })

  it('stores the chosen picture on create and update, reads it from every deck query, and keeps out-of-set keys as the default (ADR 0009)', async () => {
    const parent = await repository.create(OWNER, { ...draft, illustrationKey: 7 })
    expect(parent.illustrationKey).toBe(7)
    const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: parent.id })
    expect(child.illustrationKey).toBeNull()
    expect((await repository.getById(parent.id))?.illustrationKey).toBe(7)
    expect(new Map((await repository.list()).map((deck) => [deck.id, deck.illustrationKey]))).toEqual(new Map([[parent.id, 7], [child.id, null]]))
    expect((await repository.listLevelWithSummaries(null)).decks.find((deck) => deck.id === parent.id)?.illustrationKey).toBe(7)
    expect((await repository.listBranchWithSummaries(parent.id)).find((deck) => deck.id === parent.id)?.illustrationKey).toBe(7)
    expect((await repository.ancestors(child.id))[0]?.illustrationKey).toBe(7)

    await repository.update(parent.id, { ...draft, illustrationKey: 30 })
    expect((await repository.getById(parent.id))?.illustrationKey).toBe(30)
    await repository.update(parent.id, { ...draft, illustrationKey: null })
    expect((await repository.getById(parent.id))?.illustrationKey).toBeNull()
    await repository.update(parent.id, { ...draft, illustrationKey: 31 })
    expect((await repository.getById(parent.id))?.illustrationKey).toBeNull()
    const [stored] = await database.getAll<{ illustration_key: number | null }>('SELECT illustration_key FROM decks WHERE id = ?', [parent.id])
    expect(stored?.illustration_key).toBeNull()
  })

  it('rejects invalid drafts, unknown languages and missing parents without writing', async () => {
    await expect(repository.create(OWNER, { ...draft, firstName: ' ', secondName: '' })).rejects.toBeInstanceOf(InvalidDeckError)
    await expect(repository.create(OWNER, { ...draft, secondLanguageId: 9 })).rejects.toBeInstanceOf(UnknownLanguageError)
    await expect(repository.create(OWNER, { ...draft, parentId: 'nope' })).rejects.toBeInstanceOf(DeckNotFoundError)
    expect(await repository.list()).toEqual([])
  })

  it('refuses a sub-deck under a deck that has cards, on create and on move, and leaves the data unchanged', async () => {
    const full = await repository.create(OWNER, draft)
    const other = await repository.create(OWNER, { ...draft, firstName: 'Other' })
    await addCard('c1', full.id, 0, '2026-11-01T00:00:00.000Z')
    await expect(repository.create(OWNER, { ...draft, parentId: full.id })).rejects.toBeInstanceOf(DeckHasCardsError)
    await expect(repository.update(other.id, { ...draft, firstName: 'Other', parentId: full.id })).rejects.toBeInstanceOf(DeckHasCardsError)
    expect((await repository.getById(other.id))?.parentId).toBeNull()
    expect(await repository.list()).toHaveLength(2)
  })

  it('allows a sub-deck under an empty deck, and saving a sub-deck under its current parent', async () => {
    const parent = await repository.create(OWNER, draft)
    const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: parent.id })
    await addCard('c1', parent.id, 0, '2026-11-01T00:00:00.000Z')
    await expect(repository.update(child.id, { ...draft, firstName: 'Child renamed', parentId: parent.id })).resolves.toBeUndefined()
  })

  it('changes the languages of a deck without sub-decks, and refuses it once the deck has a sub-deck', async () => {
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('3', 'ko', 'Korean')")
    const leaf = await repository.create(OWNER, draft)
    await repository.update(leaf.id, { ...draft, secondLanguageId: 3 })
    expect(await repository.getById(leaf.id)).toMatchObject({ firstLanguageId: 1, secondLanguageId: 3 })

    await repository.create(OWNER, { ...draft, firstName: 'Child', secondLanguageId: 3, parentId: leaf.id })
    await expect(repository.update(leaf.id, { ...draft, secondLanguageId: 2 })).rejects.toBeInstanceOf(DeckLanguagesLockedError)
    expect(await repository.getById(leaf.id)).toMatchObject({ secondLanguageId: 3 })
    await repository.update(leaf.id, { ...draft, firstName: 'Renamed', secondLanguageId: 3 })
    expect(await repository.getById(leaf.id)).toMatchObject({ firstName: 'Renamed' })
  })

  it('refuses to move a deck under its own descendant', async () => {
    const root = await repository.create(OWNER, draft)
    const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: root.id })
    await expect(repository.update(root.id, { ...draft, parentId: child.id })).rejects.toBeInstanceOf(DeckCycleError)
    await repository.update(child.id, { ...draft, firstName: 'Moved', parentId: null })
    expect(await repository.getById(child.id)).toMatchObject({ firstName: 'Moved', parentId: null })
  })

  it('summarizes counts, due cards and progress over visible sub-decks', async () => {
    const root = await repository.create(OWNER, draft)
    const child = await repository.create(OWNER, { ...draft, firstName: 'Phrasal', parentId: root.id })
    const hidden = await repository.create(OWNER, { ...draft, firstName: 'Archive', parentId: root.id })
    await repository.setHidden(hidden.id, true)

    await addCard('c1', root.id, 0, '2026-11-10T00:00:00.000Z')
    await addCard('c2', root.id, 100, '2026-11-01T00:00:00.000Z')
    await addCard('c3', child.id, 1, '2026-11-09T12:00:00.000Z')
    await addCard('c4', child.id, 1, '2026-11-10T00:00:00.000Z')
    await addCard('c5', hidden.id, 100, '2026-11-01T00:00:00.000Z')
    await addCard('c6', hidden.id, 0, '2026-11-10T00:00:00.000Z')

    const byId = new Map((await repository.listWithSummaries()).map((deck) => [deck.id, deck.summary]))
    expect(byId.get(root.id)).toEqual({
      cardCount: 4,
      newCount: 1,
      dueCount: 1,
      learnedCount: 1,
      progressPercent: Math.round((0 + 100 + 12 + 12) / 4),
      subDeckCount: 1,
      learningCount: 2,
      playableCount: 4,
      earlyLearningCount: 2,
      lateLearningCount: 0,
      coverCardId: 'c3',
    })
    expect(byId.get(hidden.id)).toMatchObject({ cardCount: 2, newCount: 1 })
  })

  describe('reading less than the whole tree (one level, one branch)', () => {
    async function twoBranches() {
      const alpha = await repository.create(OWNER, { ...draft, firstName: 'Alpha' })
      const alphaChild = await repository.create(OWNER, { ...draft, firstName: 'Alpha child', parentId: alpha.id })
      const alphaHidden = await repository.create(OWNER, { ...draft, firstName: 'Alpha hidden', parentId: alpha.id })
      await repository.setHidden(alphaHidden.id, true)
      const alphaDeep = await repository.create(OWNER, { ...draft, firstName: 'Alpha deep', parentId: alphaChild.id })
      const beta = await repository.create(OWNER, { ...draft, firstName: 'Beta' })
      await addCard('a1', alphaDeep.id, 1, '2026-11-09T12:00:00.000Z')
      await addCard('a2', alphaDeep.id, 0, '2026-11-10T00:00:00.000Z')
      await addCard('a3', alphaChild.id, 100, '2026-11-01T00:00:00.000Z')
      await addCard('a4', alphaHidden.id, 0, '2026-11-10T00:00:00.000Z')
      await addCard('b1', beta.id, 1, '2026-11-09T12:00:00.000Z')
      await addCard('b2', beta.id, 0, '2026-11-10T00:00:00.000Z')
      return { alpha, alphaChild, alphaHidden, alphaDeep, beta }
    }

    it('at the roots gives the same decks and summaries as the whole list', async () => {
      await twoBranches()
      const whole = await repository.listWithSummaries()
      const roots = await repository.listLevelWithSummaries(null)
      expect(roots.decks).toEqual(whole)
      expect([...roots.deckIdsWithCards].sort()).toEqual(['deck-2', 'deck-3', 'deck-4', 'deck-5'])
    })

    it('below the roots reads only that branch: its decks and cards, with the same summaries the whole list gives them', async () => {
      const { alpha, alphaChild, alphaHidden, alphaDeep, beta } = await twoBranches()
      const whole = new Map((await repository.listWithSummaries()).map((deck) => [deck.id, deck]))
      const level = await repository.listLevelWithSummaries(alpha.id)
      expect(level.decks.map((deck) => deck.id).sort()).toEqual([alphaChild.id, alphaHidden.id, alphaDeep.id].sort())
      expect(level.decks.map((deck) => deck.id)).not.toContain(beta.id)
      for (const deck of level.decks) expect(deck).toEqual(whole.get(deck.id))
      expect([...level.deckIdsWithCards].sort()).toEqual([alphaChild.id, alphaHidden.id, alphaDeep.id].sort())
    })

    it('does not read the cards of other branches', async () => {
      const { alphaChild } = await twoBranches()
      const statements: string[] = []
      const original = database.getAll.bind(database)
      database.getAll = (async (sql: string, parameters?: unknown[]) => {
        statements.push(sql)
        return original(sql, parameters)
      }) as typeof database.getAll
      const level = await repository.listLevelWithSummaries(alphaChild.id)
      expect(level.decks.map((deck) => deck.firstName)).toEqual(['Alpha deep'])
      expect(statements.some((sql) => sql.includes('WHERE c.deck_id IN (SELECT id FROM level)'))).toBe(true)
      expect(statements.some((sql) => /FROM cards c\s+LEFT JOIN card_progress p ON p.id = c.id\s+LEFT JOIN srs_boxes b ON b.id = p.box_id\s*$/.test(sql.trim()))).toBe(false)
    })

    it('a branch is the deck and what is below it, with the same summaries the whole list gives them, and no other branch', async () => {
      const { alpha, alphaChild, alphaHidden, alphaDeep, beta } = await twoBranches()
      const whole = new Map((await repository.listWithSummaries()).map((deck) => [deck.id, deck]))
      const branch = await repository.listBranchWithSummaries(alpha.id)
      expect(branch.map((deck) => deck.id).sort()).toEqual([alpha.id, alphaChild.id, alphaHidden.id, alphaDeep.id].sort())
      expect(branch.map((deck) => deck.id)).not.toContain(beta.id)
      for (const deck of branch) expect(deck).toEqual(whole.get(deck.id))
      expect(await repository.listBranchWithSummaries('missing')).toEqual([])
    })

    it('the page of a deck reads its branch for the counts, but still knows every deck for the move targets', async () => {
      const { alpha, alphaChild, beta } = await twoBranches()
      const whole = new Map((await repository.listWithSummaries()).map((deck) => [deck.id, deck]))
      const detail = await readDeckDetail(database, alphaChild.id)
      expect(detail.deck).toEqual(whole.get(alphaChild.id))
      expect(detail.children.map((deck) => deck.firstName)).toEqual(['Alpha deep'])
      expect(detail.decks.map((deck) => deck.id).sort()).toEqual([alphaChild.id, 'deck-4'].sort())
      expect(detail.moveTargets.map((deck) => deck.id)).toContain(beta.id)
      expect(detail.moveTargets.map((deck) => deck.id)).not.toContain(alpha.id)
      expect(detail.ancestors.map((deck) => deck.id)).toEqual([alpha.id])
    })

    it('does not read the cards of other branches for a deck\'s page', async () => {
      const { alphaChild } = await twoBranches()
      const statements: string[] = []
      const original = database.getAll.bind(database)
      database.getAll = (async (sql: string, parameters?: unknown[]) => {
        statements.push(sql)
        return original(sql, parameters)
      }) as typeof database.getAll
      await readDeckDetail(database, alphaChild.id)
      expect(statements.some((sql) => sql.includes('WHERE c.deck_id IN (SELECT id FROM branch)'))).toBe(true)
      expect(statements.some((sql) => /FROM cards c\s+LEFT JOIN card_progress p ON p.id = c.id\s+LEFT JOIN srs_boxes b ON b.id = p.box_id\s*$/.test(sql.trim()))).toBe(false)
    })

    it('a deck without sub-decks gives an empty level', async () => {
      const { beta } = await twoBranches()
      expect(await repository.listLevelWithSummaries(beta.id)).toEqual({ decks: [], deckIdsWithCards: [] })
    })
  })

  it('reads the front of each deck\'s cover card with the deck list, and nothing for a deck without cards', async () => {
    const withNew = await repository.create(OWNER, draft)
    const empty = await repository.create(OWNER, { ...draft, firstName: 'Empty' })
    await addCard('late', withNew.id, 0, '2026-11-09T00:00:00.000Z')
    await addCard('early', withNew.id, 0, '2026-11-01T00:00:00.000Z')
    await database.execute("UPDATE card_sides SET text = 'mitigate' WHERE card_id = 'early'")
    await database.execute("INSERT INTO card_sides (id, card_id, side, text) VALUES ('early-s2', 'early', 'second', 'giảm nhẹ')")

    const list = await readDeckList(database)
    expect(list.decks.find((deck) => deck.id === withNew.id)?.summary.coverCardId).toBe('early')
    expect(list.decks.find((deck) => deck.id === withNew.id)?.coverText).toBe('mitigate')
    expect(list.decks.find((deck) => deck.id === empty.id)?.coverText).toBeNull()
  })

  it('deletes a deck with its sub-decks and all their card data in one transaction', async () => {
    const root = await repository.create(OWNER, draft)
    const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: root.id })
    const keep = await repository.create(OWNER, { ...draft, firstName: 'Keep' })
    await addCard('c1', root.id, 0, '2026-11-10T00:00:00.000Z')
    await addCard('c2', child.id, 1, '2026-11-10T00:00:00.000Z')
    await addCard('k1', keep.id, 0, '2026-11-10T00:00:00.000Z')

    await repository.delete(root.id)

    expect((await repository.list()).map((deck) => deck.id)).toEqual([keep.id])
    expect(await database.getAll('SELECT id FROM cards')).toEqual([{ id: 'k1' }])
    expect(await database.getAll('SELECT id FROM card_progress')).toEqual([{ id: 'k1' }])
    expect(await database.getAll('SELECT card_id FROM card_sides')).toEqual([{ card_id: 'k1' }])
    await expect(repository.delete(root.id)).rejects.toBeInstanceOf(DeckNotFoundError)
  })

  describe('several decks at once', () => {
    it('counts a deck and its own sub-deck once, in the decks and the cards a delete would remove', async () => {
      const root = await repository.create(OWNER, draft)
      const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: root.id })
      const other = await repository.create(OWNER, { ...draft, firstName: 'Other' })
      await addCard('c1', root.id, 0, '2026-11-10T00:00:00.000Z')
      await addCard('c2', child.id, 0, '2026-11-10T00:00:00.000Z')
      await addCard('o1', other.id, 0, '2026-11-10T00:00:00.000Z')

      expect(await repository.deletionImpactMany([root.id, child.id, other.id])).toEqual({ deckCount: 3, cardCount: 3 })
      expect(await repository.subtreeIdsOf([root.id, child.id]).then((found) => found.sort())).toEqual([root.id, child.id].sort())
      expect(await repository.deletionImpactMany([])).toEqual({ deckCount: 0, cardCount: 0 })
    })

    it('hides and shows several decks in one transaction: a deck that is gone stops the whole change', async () => {
      const a = await repository.create(OWNER, draft)
      const b = await repository.create(OWNER, { ...draft, firstName: 'B' })
      await repository.setHiddenMany([a.id, b.id], true)
      expect((await repository.list()).every((deck) => deck.isHidden)).toBe(true)
      await repository.setHiddenMany([a.id], false)
      expect((await repository.list()).filter((deck) => deck.isHidden).map((deck) => deck.id)).toEqual([b.id])

      await expect(repository.setHiddenMany([a.id, 'gone'], true)).rejects.toBeInstanceOf(DeckNotFoundError)
      expect((await repository.list()).filter((deck) => deck.isHidden).map((deck) => deck.id)).toEqual([b.id])
    })

    it('deletes several decks with their sub-decks and cards, or nothing when one is gone', async () => {
      const root = await repository.create(OWNER, draft)
      const child = await repository.create(OWNER, { ...draft, firstName: 'Child', parentId: root.id })
      const other = await repository.create(OWNER, { ...draft, firstName: 'Other' })
      const keep = await repository.create(OWNER, { ...draft, firstName: 'Keep' })
      await addCard('c1', child.id, 0, '2026-11-10T00:00:00.000Z')
      await addCard('k1', keep.id, 0, '2026-11-10T00:00:00.000Z')

      await expect(repository.deleteMany([root.id, 'gone'])).rejects.toBeInstanceOf(DeckNotFoundError)
      expect(await repository.list()).toHaveLength(4)

      await repository.deleteMany([root.id, child.id, other.id])
      expect((await repository.list()).map((deck) => deck.id)).toEqual([keep.id])
      expect(await database.getAll('SELECT id FROM cards')).toEqual([{ id: 'k1' }])
    })
  })
  describe('a parent cycle already in the data (two devices moved decks offline)', () => {
    let a: string
    let b: string

    beforeEach(async () => {
      a = (await repository.create(OWNER, draft)).id
      b = (await repository.create(OWNER, { ...draft, parentId: a })).id
      await database.execute('UPDATE decks SET parent_id = ? WHERE id = ?', [b, a])
    })

    it('lists each ancestor once instead of repeating the cycle up to the depth cap', async () => {
      expect((await repository.ancestors(b)).map((deck) => deck.id)).toEqual([a])
      expect((await repository.ancestors(a)).map((deck) => deck.id)).toEqual([b])
    })

    it('tells the deck page that Back must not follow the parent links', async () => {
      const detail = await readDeckDetail(database, b)
      expect(detail.inParentCycle).toBe(true)
      expect(detail.ancestors.map((deck) => deck.id)).toEqual([a])
    })

    it('does not offer a way round the cycle: only the deck shown as its root lists the other as a sub-deck', async () => {
      const [first, second] = [a, b].sort()
      expect((await readDeckDetail(database, first!)).children.map((deck) => deck.id)).toEqual([second])
      expect((await readDeckDetail(database, second!)).children).toEqual([])
    })

    it('counts the cards a study scope on the deck would use, for every deck of the cycle', async () => {
      await addCard('ca1', a, 0, '2026-11-10T00:00:00.000Z')
      await addCard('ca2', a, 0, '2026-11-10T00:00:00.000Z')
      await addCard('cb1', b, 0, '2026-11-10T00:00:00.000Z')
      for (const deck of await repository.listWithSummaries()) {
        const scope = await database.getAll<{ id: string }>(selectSubtreeCardIds.sql, [JSON.stringify([deck.id])])
        expect(scope).toHaveLength(3)
        expect(deck.summary.cardCount).toBe(3)
      }
    })

    it('deletes both decks whichever one is deleted, like the server cascade', async () => {
      await addCard('c1', a, 0, '2026-11-10T00:00:00.000Z')
      expect(await repository.deletionImpact(b)).toEqual({ deckCount: 2, cardCount: 1 })
      await repository.delete(b)
      expect(await repository.list()).toEqual([])
      expect(await database.getAll('SELECT id FROM cards')).toEqual([])
    })
  })
})

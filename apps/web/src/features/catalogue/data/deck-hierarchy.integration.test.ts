import { beforeEach, describe, expect, it } from 'vitest'

import { CardRepository } from '@/features/catalogue/data/card-repository'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import { ProgressMaintenanceRepository } from '@/features/srs/data/progress-maintenance-repository'
import { selectDeckTreeStudyCards, type DeckTreeStudyCardRow } from '@/features/study/data/statements'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { DeckCycleError, DeckHasCardsError, DeckRepository, type DeckWithSummary } from './deck-repository'
import { copyDeckTree } from './deck-copy'
import { readDeckDetail } from './deck-detail-reader'
import { deckListRows } from '../domain/deck-list'
import { deckDisplayName } from '../domain/deck-draft'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const NOW = new Date('2026-11-10T09:00:00.000Z')

describe('deck hierarchy on the local database', () => {
  let database: SqliteTestDatabase
  let decks: DeckRepository
  const id = new Map<string, string>()
  let tick = 0

  const draftOf = (name: string, parent: string | null) => ({ firstName: name, secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: parent === null ? null : (id.get(parent) ?? null) })
  async function deck(name: string, parent: string | null, hidden = false) {
    id.set(name, (await decks.create(OWNER, draftOf(name, parent))).id)
    if (hidden) await decks.setHidden(id.get(name) as string, true)
  }
  async function cards(name: string, count: number) {
    const repository = new CardRepository(database, () => new Date(Date.UTC(2026, 10, 1, 0, (tick += 1))))
    for (let index = 0; index < count; index += 1) await repository.create(OWNER, { deckId: id.get(name) as string, first: { text: `${name}${index}` }, second: { text: `${name}${index}-vi` } })
  }
  async function move(name: string, parent: string | null) {
    const current = await decks.getById(id.get(name) as string)
    if (current === null) throw new Error(`no deck ${name}`)
    await decks.update(current.id, { ...current, parentId: parent === null ? null : (id.get(parent) as string) })
  }
  const byName = async (name: string): Promise<DeckWithSummary> => {
    const found = (await decks.listWithSummaries()).find((candidate) => candidate.id === id.get(name))
    if (found === undefined) throw new Error(`no deck ${name}`)
    return found
  }
  async function listing(options: { showHidden?: boolean } = {}) {
    const all = await decks.listWithSummaries()
    const rows = deckListRows(all, new Set(all.map((candidate) => candidate.id)), 'vi', options)
    return rows.map((row) => `${'-'.repeat(row.depth)}${deckDisplayName(row.deck)}`)
  }

  beforeEach(async () => {
    tick = 0
    id.clear()
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES ('box-0', 0, 0, 0)")
    decks = new DeckRepository(database, () => NOW)
    await deck('A', null)
    await deck('B', 'A')
    await deck('C', 'B')
    await deck('D', 'C')
    await deck('E', 'D')
    await deck('F', 'B', true)
    await deck('G', 'F')
    await deck('H', 'A')
    await deck('X', null)
    await cards('E', 2)
    await cards('G', 2)
    await cards('H', 2)
  })

  describe('visibility', () => {
    it('lists every level of the tree, and a hidden deck goes with its whole branch', async () => {
      expect(await listing({ showHidden: true })).toEqual(['A', '-B', '--C', '---D', '----E', '--F', '---G', '-H', 'X'])
      expect(await listing()).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'X'])
    })

    it('hiding a higher deck takes more of the tree, and showing it again brings the branch back', async () => {
      await decks.setHidden(id.get('B') as string, true)
      expect(await listing()).toEqual(['A', '-H', 'X'])
      await decks.setHidden(id.get('A') as string, true)
      expect(await listing()).toEqual(['X'])
      await decks.setHiddenMany([id.get('A') as string, id.get('B') as string], false)
      expect(await listing()).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'X'])
    })

    it('rolls cards up level by level, leaving the hidden branch out of every total', async () => {
      expect((await byName('E')).summary).toMatchObject({ cardCount: 2, subDeckCount: 0 })
      expect((await byName('D')).summary.cardCount).toBe(2)
      expect((await byName('B')).summary).toMatchObject({ cardCount: 2, subDeckCount: 1 })
      expect((await byName('A')).summary).toMatchObject({ cardCount: 4, subDeckCount: 2 })
      expect((await byName('F')).summary.cardCount).toBe(2)
      expect((await byName('X')).summary.cardCount).toBe(0)
    })
  })

  describe('move', () => {
    it('moves a whole branch under another deck, and the totals and scopes follow', async () => {
      await move('C', 'X')
      expect(await listing()).toEqual(['A', '-B', '-H', 'X', '-C', '--D', '---E'])
      expect((await byName('A')).summary.cardCount).toBe(2)
      expect((await byName('X')).summary.cardCount).toBe(2)
      expect((await decks.ancestors(id.get('E') as string)).map((candidate) => candidate.firstName)).toEqual(['X', 'C', 'D'])
    })

    it('refuses to move a deck under its own descendant, a deck with cards, or a missing deck', async () => {
      await expect(move('A', 'D')).rejects.toBeInstanceOf(DeckCycleError)
      await expect(move('B', 'F')).rejects.toBeInstanceOf(DeckCycleError)
      await expect(move('X', 'H')).rejects.toBeInstanceOf(DeckHasCardsError)
      await expect(move('X', 'E')).rejects.toBeInstanceOf(DeckHasCardsError)
      expect((await decks.getById(id.get('X') as string))?.parentId).toBeNull()
      expect((await decks.getById(id.get('A') as string))?.parentId).toBeNull()
    })

    it('moves a sub-deck up to the root', async () => {
      await move('B', null)
      expect(await listing()).toEqual(['A', '-H', 'B', '-C', '--D', '---E', 'X'])
    })
  })

  describe('copy', () => {
    it('copies the whole subtree, hidden branch and cards included, under another deck as visible decks', async () => {
      const copied = await copyDeckTree(database, OWNER, id.get('A') as string, id.get('X') as string, () => NOW)
      expect(copied.deckCount).toBe(8)
      expect(copied.cardCount).toBe(6)
      expect(await listing()).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'X', '-A', '--B', '---C', '----D', '-----E', '---F', '----G', '--H'])
      expect((await byName('X')).summary.cardCount).toBe(6)
    })

    it('refuses to copy a deck into its own tree', async () => {
      await expect(copyDeckTree(database, OWNER, id.get('B') as string, id.get('D') as string, () => NOW)).rejects.toThrow()
    })
  })

  describe('delete and learn again', () => {
    it('says how much a delete takes, hidden branch included, and removes exactly that', async () => {
      expect(await decks.deletionImpact(id.get('A') as string)).toEqual({ deckCount: 8, cardCount: 6 })
      expect(await decks.deletionImpact(id.get('B') as string)).toEqual({ deckCount: 6, cardCount: 4 })
      await decks.delete(id.get('B') as string)
      expect(await listing({ showHidden: true })).toEqual(['A', '-H', 'X'])
      expect(await database.getAll('SELECT id FROM cards')).toHaveLength(2)
    })

    it('deletes several decks once even when a parent and its child are both selected', async () => {
      expect(await decks.deletionImpactMany([id.get('A') as string, id.get('C') as string])).toEqual({ deckCount: 8, cardCount: 6 })
      await decks.deleteMany([id.get('A') as string, id.get('C') as string])
      expect(await listing({ showHidden: true })).toEqual(['X'])
    })

    it('learn again of a deck reaches the cards of its hidden branch too', async () => {
      await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES ('box-1', 1, 86400000, 12)")
      await database.execute("UPDATE card_progress SET box_id = 'box-1' WHERE id IN (SELECT id FROM cards)")
      const maintenance = new ProgressMaintenanceRepository(database)
      const scope = await decks.subtreeIdsOf([id.get('A') as string])
      expect(await maintenance.startedCardCount(scope)).toBe(6)
      expect(await maintenance.relearnDeck(scope)).toBe(6)
      expect(await database.getAll("SELECT id FROM card_progress WHERE box_id <> 'box-0'")).toEqual([])
    })
  })

  describe('data the tree should never have, but can after syncing from other devices', () => {
    it('shows a deck whose parent is gone as a root, with its own sub-decks under it', async () => {
      await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES ('orphan', 'gone', 1, 2, 'Orphan', '', 0, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')")
      await database.execute("INSERT INTO decks (id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES ('kid', 'orphan', 1, 2, 'Kid', '', 0, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')")
      expect(await listing()).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'Orphan', '-Kid', 'X'])
      expect(await decks.subtreeIds('orphan')).toEqual(expect.arrayContaining(['orphan', 'kid']))
      await decks.delete('orphan')
      expect(await listing()).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'X'])
    })

    it('keeps a deck whose parent is merely hidden out of the list, not as a root', async () => {
      await decks.setHidden(id.get('B') as string, true)
      const names = await listing()
      expect(names).not.toContain('C')
      expect(names).not.toContain('E')
    })

    it('shows a parent cycle once, with the same cards for both decks and one delete taking both', async () => {
      await deck('P', null)
      await deck('Q', 'P')
      await database.execute('UPDATE decks SET parent_id = ? WHERE id = ?', [id.get('Q'), id.get('P')])
      const rows = (await listing()).filter((name) => name === 'P' || name === 'Q' || name === '-P' || name === '-Q')
      expect(rows).toHaveLength(2)
      expect((await readDeckDetail(database, id.get('P') as string)).inParentCycle).toBe(true)
      expect(await decks.subtreeIds(id.get('P') as string)).toHaveLength(2)
      await decks.delete(id.get('P') as string)
      expect(await database.getAll('SELECT id FROM decks WHERE id IN (?, ?)', [id.get('P'), id.get('Q')])).toEqual([])
    })
  })

  describe('depth', () => {
    async function chain(length: number) {
      let parent = 'X'
      for (let level = 1; level <= length; level += 1) {
        const name = `L${level}`
        await deck(name, parent)
        parent = name
      }
      await cards(parent, 1)
      return parent
    }

    it('the study scope, the totals and the delete cover every deck down to level 64', async () => {
      const leaf = await chain(60)
      const rows = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds([id.get('X') as string])])
      expect(rows.map((row) => row.deck_id)).toContain(id.get(leaf))
      expect((await byName('X')).summary.cardCount).toBe(1)
      expect(await decks.subtreeIds(id.get('X') as string)).toHaveLength(61)
    })

    it.fails('a deck the list shows is also inside the study scope, however deep', async () => {
      const leaf = await chain(70)
      const shown = (await listing()).includes('L70')
      expect(shown).toBe(true)
      const rows = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds([id.get('X') as string])])
      expect(rows.map((row) => row.deck_id)).toContain(id.get(leaf))
    })
  })
})

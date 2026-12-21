import { beforeEach, describe, expect, it } from 'vitest'

import { openAutoPlay } from '@/features/autoplay/data/auto-play-session'
import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository, type DeckWithSummary } from '@/features/catalogue/data/deck-repository'
import { openReviewSession } from '@/features/review/data/review-session'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import type { ReviewMode } from '@/features/srs/data/review-repository'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readLearnSummary } from './learn-summary'
import { learningCandidates } from './learning-session'
import { selectDeckTreeStudyCards, type DeckTreeStudyCardRow } from './statements'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000
const NOW = new Date('2026-11-10T09:00:00.000Z')

describe('study scope: shown counts equal the cards each mode takes', () => {
  let database: SqliteTestDatabase
  let decks: DeckRepository
  const deckIds = new Map<string, string>()
  let tick = 0

  async function deck(name: string, parent: string | null, hidden = false) {
    const created = await decks.create(OWNER, { firstName: name, secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: parent === null ? null : (deckIds.get(parent) ?? null) })
    if (hidden) await decks.setHidden(created.id, true)
    deckIds.set(name, created.id)
  }

  async function fiveCards(name: string) {
    const cards = new CardRepository(database, () => new Date(Date.UTC(2026, 10, 1, 0, (tick += 1))))
    const deckId = deckIds.get(name) as string
    const states: [string, string, number, number][] = [
      ['new', 'box-0', 0, 0],
      ['due', 'box-1', 2 * DAY, 0],
      ['waiting', 'box-1', 0, 0],
      ['learned', 'box-100', 0, 0],
      ['excluded', 'box-0', 0, 1],
    ]
    for (const [label, box, answeredAgo, excluded] of states) {
      const card = await cards.create(OWNER, { deckId, first: { text: `${name}-${label}` }, second: { text: `${name}-${label}-vi` } })
      await database.execute('UPDATE card_progress SET box_id = ?, last_answered_at = ?, is_excluded = ? WHERE id = ?', [box, new Date(NOW.getTime() - answeredAgo).toISOString(), excluded, card.id])
    }
  }

  beforeEach(async () => {
    tick = 0
    deckIds.clear()
    database = new SqliteTestDatabase(localSchemaSql())
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
    await database.execute(
      `INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES
        ('box-0', 0, 0, 0, 'move_to_first_box', '2026-01-01'),
        ('box-1', 1, ${DAY}, 12, 'move_to_first_box', '2026-01-01'),
        ('box-100', 100, 0, 100, 'move_to_first_box', '2026-01-01')`,
    )
    await database.execute('INSERT INTO study_settings (id, shuffle_cards, window_size) VALUES (?, 0, 5)', [OWNER])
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
    for (const leaf of ['E', 'G', 'H', 'X']) await fiveCards(leaf)
  })

  async function summaryOf(name: string): Promise<DeckWithSummary['summary']> {
    const found = (await decks.listWithSummaries()).find((candidate) => candidate.id === deckIds.get(name))
    if (found === undefined) throw new Error(`no deck ${name}`)
    return found.summary
  }

  async function reviewCount(name: string, mode: ReviewMode): Promise<number> {
    const opened = await openReviewSession(database, { ownerId: OWNER, scope: deckIds.get(name) as string, now: NOW, mode })
    return opened.kind === 'ready' ? opened.queue.length : 0
  }

  async function learnCount(name: string): Promise<number> {
    const rows = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds([deckIds.get(name) as string])])
    return learningCandidates(rows, new Map(), []).length
  }

  async function autoPlayCount(name: string): Promise<number> {
    const opened = await openAutoPlay(database, { ownerId: OWNER, deckId: deckIds.get(name) as string })
    return opened.kind === 'ready' ? opened.cards.length + opened.remainingIds.length : 0
  }

  it.each(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X'])('deck %s: every figure equals what its mode takes', async (name) => {
    const summary = await summaryOf(name)
    expect(summary.newCount).toBe(await learnCount(name))
    expect(summary.dueCount).toBe(await reviewCount(name, 'repeat'))
    expect(summary.learningCount).toBe(await reviewCount(name, 'repeat_intermediate'))
    expect(summary.learnedCount).toBe(await reviewCount(name, 'check'))
    expect(summary.playableCount).toBe(await autoPlayCount(name))
  })

  it('the root: the new cards its button counts are the cards Learn takes from every root deck of the pair', async () => {
    const pair = { firstLanguageId: 1, secondLanguageId: 2 }
    expect((await readLearnSummary(database, pair))?.newCount).toBe(3)
    const rows = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds(await decks.visibleRootIdsOfPair(pair))])
    expect(learningCandidates(rows, new Map(), [])).toHaveLength(3)

    await decks.setHidden(deckIds.get('A') as string, true)
    expect((await readLearnSummary(database, pair))?.newCount).toBe(1)
    const visible = await database.getAll<DeckTreeStudyCardRow>(selectDeckTreeStudyCards.sql, [jsonIds(await decks.visibleRootIdsOfPair(pair))])
    expect(learningCandidates(visible, new Map(), [])).toHaveLength(1)
  })

  it('every mode, Learn included, leaves the hidden branch out, like every total', async () => {
    const summary = await summaryOf('A')
    expect(summary.newCount).toBe(2)
    expect(await learnCount('A')).toBe(2)
    expect(summary.dueCount).toBe(2)
    expect(summary.learningCount).toBe(4)
    expect(summary.learnedCount).toBe(2)
    expect(summary.playableCount).toBe(8)
    expect(summary.cardCount).toBe(10)
  })

  it('a hidden deck played itself counts its own cards and its visible sub-decks (no mode tests the deck being played)', async () => {
    const summary = await summaryOf('F')
    expect(summary.newCount).toBe(1)
    expect(summary.dueCount).toBe(1)
    expect(summary.playableCount).toBe(4)
  })

  it('a deck with only excluded cards offers nothing to Auto play', async () => {
    const lonely = await decks.create(OWNER, { firstName: 'Lonely', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const card = await new CardRepository(database).create(OWNER, { deckId: lonely.id, first: { text: 'only' }, second: { text: 'one' } })
    await database.execute('UPDATE card_progress SET is_excluded = 1 WHERE id = ?', [card.id])
    const summary = (await decks.listWithSummaries()).find((candidate) => candidate.id === lonely.id)?.summary
    expect(summary).toMatchObject({ cardCount: 1, playableCount: 0, newCount: 0 })
    expect(await openAutoPlay(database, { ownerId: OWNER, deckId: lonely.id })).toMatchObject({ kind: 'empty' })
  })

  it('a card with no progress row yet is a new card for the totals and for Learn alike (BR-SRS-037)', async () => {
    const fresh = await decks.create(OWNER, { firstName: 'Fresh', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    deckIds.set('Fresh', fresh.id)
    const card = await new CardRepository(database).create(OWNER, { deckId: fresh.id, first: { text: 'late' }, second: { text: 'late-vi' } })
    await database.execute('DELETE FROM card_progress WHERE id = ?', [card.id])
    const summary = await summaryOf('Fresh')
    expect(summary).toMatchObject({ cardCount: 1, newCount: 1, playableCount: 1 })
    expect(summary.newCount).toBe(await learnCount('Fresh'))
  })
})

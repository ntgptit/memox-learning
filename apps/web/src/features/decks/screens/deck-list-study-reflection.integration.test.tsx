import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository, DeckRepository } from '@/features/catalogue'
import { ReviewRepository } from '@/features/srs'
import { StudySessionRepository } from '@/features/study'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'

import { DeckListScreen } from './deck-list-screen'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000
const BOX_INTERVALS: Record<number, number> = {
  0: 0,
  1: DAY,
  2: 2 * DAY,
  3: 3 * DAY,
  4: 7 * DAY,
  5: 14 * DAY,
  6: 30 * DAY,
  7: 90 * DAY,
  100: 0,
}

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: OWNER } } } }),
}))

async function createSeededDatabase() {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  for (const [position, interval] of Object.entries(BOX_INTERVALS)) {
    const percent = Number(position) === 100 ? 100 : Math.round((Number(position) / 7) * 100)
    await database.execute(
      "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, ?, 'move_to_first_box', '2026-01-01T00:00:00.000Z')",
      [`box-${position}`, Number(position), interval, percent],
    )
  }
  await database.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1', 'review', 1), ('2', 'match', 2), ('3', 'guess', 3), ('4', 'recall', 4), ('5', 'fill', 5)")
  return database
}

describe('DeckListScreen DB -> UI study & SRS reflection', () => {
  const matchMedia = window.matchMedia
  let database: LiveSqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let sessions: StudySessionRepository
  let reviews: ReviewRepository

  beforeEach(async () => {
    clearReadCache()
    resetToasts()
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    database = await createSeededDatabase()
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)
    reviews = new ReviewRepository(database)
  })

  afterEach(() => {
    window.matchMedia = matchMedia
    local.current = null
  })

  async function seedDeckWithTwoCards() {
    const deck = await decks.create(OWNER, { firstName: 'Món ăn Hàn Quốc', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const c1 = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    const c2 = await cards.create(OWNER, { deckId: deck.id, first: { text: '국수' }, second: { text: 'mì sợi' } })
    return { deck, c1, c2 }
  }

  it('shows new cards in LibraryBand and reflects deck-level open session lifecycle', async () => {
    const { deck, c1, c2 } = await seedDeckWithTwoCards()
    await renderWithRouter(<DeckListScreen />, '/decks')

    expect(await screen.findByRole('heading', { name: 'Cả thư viện' })).toBeInTheDocument()
    expect(screen.getByText('0 thẻ đến hạn, 2 thẻ mới')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học 2 thẻ mới' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
    expect(screen.getByRole('link', { name: 'Món ăn Hàn Quốc' })).toHaveAccessibleDescription('2 thẻ · Đã thuộc 0% · 2 thẻ mới')

    const deckSession = await sessions.start(OWNER, deck.id, [c1.id, c2.id])
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const openMenu = await screen.findByRole('menu')
    expect(within(openMenu).getAllByRole('menuitem')[0]).toHaveAccessibleName('Tiếp tục học')
    expect(within(openMenu).getAllByRole('menuitem')[0]).toHaveAttribute('href', `/decks/${deck.id}/learn?session=continue`)
    expect(screen.getByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')

    await sessions.complete(deckSession.id, deckSession.state)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const restoredMenu = await screen.findByRole('menu')
    await waitFor(() => expect(within(restoredMenu).getAllByRole('menuitem')[0]).toHaveAccessibleName('Học 2 thẻ mới'))
    await userEvent.keyboard('{Escape}')

    const anotherDeckSession = await sessions.start(OWNER, deck.id, [c1.id, c2.id])
    await sessions.discard(anotherDeckSession.id)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const menuAfterDiscard = await screen.findByRole('menu')
    expect(within(menuAfterDiscard).getAllByRole('menuitem')[0]).toHaveAccessibleName('Học 2 thẻ mới')
  })

  it('switches LibraryBand to resume when an open root session exists and back after discard or complete', async () => {
    const { c1, c2 } = await seedDeckWithTwoCards()
    await renderWithRouter(<DeckListScreen />, '/decks')

    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()

    const rootSession = await sessions.start(OWNER, { firstLanguageId: 1, secondLanguageId: 2 }, [c1.id, c2.id])
    const resumeLink = await screen.findByRole('link', { name: 'Tiếp tục học' })
    expect(resumeLink).toHaveAttribute('href', '/decks/learn?first=1&second=2')
    expect(screen.getByText('Học tiếp từ chỗ bạn dừng.')).toBeInTheDocument()

    await sessions.discard(rootSession.id)
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()

    const secondRoot = await sessions.start(OWNER, { firstLanguageId: 1, secondLanguageId: 2 }, [c1.id, c2.id])
    expect(await screen.findByRole('link', { name: 'Tiếp tục học' })).toBeInTheDocument()

    await sessions.complete(secondRoot.id, secondRoot.state)
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()
  })

  it('updates counts, review priority, and learned completion as cards progress through SRS boxes', async () => {
    const { c1, c2 } = await seedDeckWithTwoCards()
    await renderWithRouter(<DeckListScreen />, '/decks')
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()

    const nowIso = new Date().toISOString()
    await database.execute("UPDATE card_progress SET box_id = 'box-1', attempt_count = 1, success_count = 1, last_answered_at = ?, updated_at = ? WHERE id = ?", [nowIso, nowIso, c1.id])
    expect(await screen.findByText('0 thẻ đến hạn, 1 thẻ mới')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học 1 thẻ mới' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Món ăn Hàn Quốc' })).toHaveAccessibleDescription('2 thẻ · Đã thuộc 0% · 1 thẻ mới')

    const twoDaysAgo = new Date(Date.now() - 2 * DAY).toISOString()
    await database.execute('UPDATE card_progress SET last_answered_at = ? WHERE id = ?', [twoDaysAgo, c1.id])
    expect(await screen.findByText('1 thẻ đến hạn, 1 thẻ mới')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ôn tập 1 thẻ' })).toHaveAttribute('href', '/decks/review?first=1&second=2')
    expect(screen.getByRole('link', { name: 'Món ăn Hàn Quốc' })).toHaveAccessibleDescription('2 thẻ · Đã thuộc 0%')
    expect(screen.getByText('1 cần ôn')).toBeInTheDocument()

    await database.writeTransaction((transaction) => reviews.recordAnswer(transaction, { ownerId: OWNER, cardId: c1.id, outcome: 'correct', now: new Date() }))
    expect(await screen.findByText('0 thẻ đến hạn, 1 thẻ mới')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học 1 thẻ mới' })).toBeInTheDocument()

    const finishedAt = new Date().toISOString()
    await database.execute("UPDATE card_progress SET box_id = 'box-100', last_answered_at = ?, updated_at = ? WHERE id IN (?, ?)", [finishedAt, finishedAt, c1.id, c2.id])
    expect(await screen.findByRole('heading', { name: 'Hôm nay xong rồi' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Đã thuộc 100%' })).toHaveAttribute('aria-valuenow', '100')
    expect(screen.queryByRole('link', { name: /Ôn tập|Học|Tiếp tục/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đã thuộc 1' })).toBeInTheDocument()
  })
})

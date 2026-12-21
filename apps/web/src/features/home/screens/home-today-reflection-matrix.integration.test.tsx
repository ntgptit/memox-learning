import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository, DeckRepository } from '@/features/catalogue'
import { recordReviewAnswer } from '@/features/review/data/review-session'
import { ProgressMaintenanceRepository } from '@/features/srs'
import { StudySessionRepository } from '@/features/study'
import { SessionWriter } from '@/features/study/data/session-writer'
import { answerReview } from '@/features/study/domain/new-learning-session'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'

import { HomeScreen } from './home-screen'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: OWNER, user_metadata: {}, email: 'test@example.test' } } } }),
}))
vi.mock('@/features/exams', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/exams')>()),
  useExamHomeSummary: () => ({ status: 'ready', summary: { running: null, openExamCount: 0, closedAttemptCount: 0 } }),
  useExamHomeSamples: () => [],
}))
vi.mock('@/features/classes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/classes')>()),
  useMyClasses: () => ({ state: { status: 'ready', value: [] } }),
  useMyAssignments: () => ({ state: { status: 'ready', value: [] } }),
}))
vi.mock('@/features/curated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/curated')>()),
  listLibrary: async () => [],
}))

async function createSeededDatabase() {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute(
    "INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')",
  )
  for (const position of [0, 1, 2, 3, 4, 5, 6, 7, 100]) {
    const interval = position === 0 || position === 100 ? 0 : position * DAY
    const percent = position === 100 ? 100 : Math.round((position / 7) * 100)
    await database.execute(
      "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, ?, 'move_to_first_box', '2026-01-01T00:00:00.000Z')",
      [`box-${position}`, position, interval, percent],
    )
  }
  await database.execute(
    "INSERT INTO study_games (id, code, sort_order) VALUES ('1', 'review', 1), ('2', 'match', 2), ('3', 'guess', 3), ('4', 'recall', 4), ('5', 'fill', 5)",
  )
  return database
}

async function learnCardToBox1(sessions: StudySessionRepository, deckId: string, cardId: string, at: Date) {
  const session = await sessions.start(OWNER, deckId, [cardId], ['review'])
  const writer = new SessionWriter({
    repository: sessions,
    sessionId: session.id,
    ownerId: OWNER,
    clock: () => at,
    onError: (error) => {
      throw error
    },
  })
  const step = answerReview(session.state)
  await writer.saveAnswer({ state: step.state, passed: { cardId, step: 'review' }, answer: step.answer, finished: step.finished })
}

async function seedDueCards(cards: CardRepository, sessions: StudySessionRepository, deckId: string, count: number, at: Date) {
  const created: string[] = []
  for (let index = 0; index < count; index += 1) {
    const card = await cards.create(OWNER, { deckId, first: { text: `word-${index}` }, second: { text: `meaning-${index}` } })
    await learnCardToBox1(sessions, deckId, card.id, at)
    created.push(card.id)
  }
  return created
}

async function advanceToLearned(database: LiveSqliteTestDatabase, sessions: StudySessionRepository, deckId: string, cardId: string, at: Date) {
  await learnCardToBox1(sessions, deckId, cardId, at)
  for (let step = 0; step < 7; step += 1) {
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'test-device', cardId, outcome: 'correct', now: at, countDay: false })
  }
}

describe('HomeScreen priority carousel, hidden deck & maintenance reflection', () => {
  let database: LiveSqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let sessions: StudySessionRepository
  let maintenance: ProgressMaintenanceRepository

  beforeEach(async () => {
    clearReadCache()
    resetToasts()
    database = await createSeededDatabase()
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)
    maintenance = new ProgressMaintenanceRepository(database)
  })

  afterEach(() => {
    local.current = null
  })

  it('ranks start, top-3 review decks, resume priority, and updates totals when hiding a deck', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * DAY)
    const { container } = await renderWithRouter(<HomeScreen />, '/')
    expect(await screen.findByRole('heading', { name: 'Thêm bộ thẻ đầu tiên' })).toBeInTheDocument()

    const deck5 = await decks.create(OWNER, { firstName: 'Bộ 5 thẻ', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const deck3 = await decks.create(OWNER, { firstName: 'Bộ 3 thẻ', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const deck2 = await decks.create(OWNER, { firstName: 'Bộ 2 thẻ', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const deck1 = await decks.create(OWNER, { firstName: 'Bộ 1 thẻ', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })

    await act(async () => {
      await seedDueCards(cards, sessions, deck5.id, 5, twoDaysAgo)
      await seedDueCards(cards, sessions, deck3.id, 3, twoDaysAgo)
      await seedDueCards(cards, sessions, deck2.id, 2, twoDaysAgo)
      await seedDueCards(cards, sessions, deck1.id, 1, twoDaysAgo)
    })

    await waitFor(() => expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Ôn tập 11 thẻ trong 4 bộ'))
    const topDecksList = screen.getByRole('list', { name: 'Bộ nhiều thẻ đến hạn nhất' })
    const topRows = within(topDecksList).getAllByRole('listitem')
    expect(topRows).toHaveLength(3)
    expect(topRows[0]).toHaveTextContent('Bộ 5 thẻ')
    expect(topRows[0]).toHaveTextContent('5')
    expect(topRows[1]).toHaveTextContent('Bộ 3 thẻ')
    expect(topRows[1]).toHaveTextContent('3')
    expect(topRows[2]).toHaveTextContent('Bộ 2 thẻ')
    expect(topRows[2]).toHaveTextContent('2')

    const freshCard = await cards.create(OWNER, { deckId: deck1.id, first: { text: '물' }, second: { text: 'nước' } })
    await act(async () => {
      await sessions.start(OWNER, deck1.id, [freshCard.id], ['review', 'guess'])
    })

    await waitFor(() => expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Tiếp tục học mới: Bộ 1 thẻ'))
    expect(container.querySelector('[data-at="after"]')).toHaveTextContent('Ôn tập 11 thẻ trong 4 bộ')

    await act(async () => {
      await decks.setHidden(deck5.id, true)
    })

    await waitFor(() => expect(container).toHaveTextContent('Còn 6 thẻ đến hạn'))
    expect(container.querySelector('[data-at="after"]')).toHaveTextContent('Ôn tập 6 thẻ trong 3 bộ')
    const studying = container.querySelector('[data-part="sec"]')!
    expect(studying).not.toHaveTextContent('Bộ 5 thẻ')
    expect(studying).toHaveTextContent('Bộ 3 thẻ')
    expect(studying).toHaveTextContent('Bộ 2 thẻ')
    expect(studying).toHaveTextContent('Bộ 1 thẻ')
  })

  it('updates studying learned percent and next-step slides after relearnDeck, setExcluded, and resetStatistics', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * DAY)
    const deck = await decks.create(OWNER, { firstName: 'Bộ bảo trì', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const c1 = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    const c2 = await cards.create(OWNER, { deckId: deck.id, first: { text: '국수' }, second: { text: 'mì sợi' } })
    await advanceToLearned(database, sessions, deck.id, c1.id, twoDaysAgo)
    await advanceToLearned(database, sessions, deck.id, c2.id, twoDaysAgo)

    const { container } = await renderWithRouter(<HomeScreen />, '/')
    await screen.findByRole('heading', { name: 'Thêm bộ thẻ đầu tiên' })
    const studying = () => container.querySelector('[data-part="sec"]')
    expect(studying()).toHaveTextContent('100%')

    await act(async () => {
      await maintenance.relearnDeck([deck.id])
    })
    await waitFor(() => expect(studying()).toHaveTextContent('0%'))
    expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Học 2 thẻ mới trong 1 bộ')

    await act(async () => {
      await advanceToLearned(database, sessions, deck.id, c1.id, twoDaysAgo)
      await advanceToLearned(database, sessions, deck.id, c2.id, twoDaysAgo)
    })
    const c3 = await cards.create(OWNER, { deckId: deck.id, first: { text: '밥' }, second: { text: 'cơm' } })
    await waitFor(() => expect(studying()).toHaveTextContent('67%'))
    expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Học 1 thẻ mới trong 1 bộ')

    await act(async () => {
      await maintenance.setExcluded([c3.id], true)
    })
    await waitFor(() => expect(studying()).toHaveTextContent('100%'))
    expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Thêm bộ thẻ đầu tiên')

    await act(async () => {
      await maintenance.resetStatistics([deck.id])
    })
    await waitFor(() => expect(studying()).toHaveTextContent('0%'))
    expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Học 2 thẻ mới trong 1 bộ')
  })
})

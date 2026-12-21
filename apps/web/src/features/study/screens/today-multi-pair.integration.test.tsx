import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository, DeckRepository } from '@/features/catalogue'
import { ProgressMaintenanceRepository, SrsSettingsRepository } from '@/features/srs'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'

import { SessionWriter } from '../data/session-writer'
import { StudySessionRepository } from '../data/study-session-repository'
import { answerReview } from '../domain/new-learning-session'
import { TodayScreen } from './today-screen'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000
const DEFAULT_INTERVALS = {
  1: DAY,
  2: 2 * DAY,
  3: 3 * DAY,
  4: 7 * DAY,
  5: 14 * DAY,
  6: 30 * DAY,
  7: 90 * DAY,
} as const

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))

async function createSeededDatabase(box1Days = 1) {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute(
    "INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr'), ('3', 'en', 'English', 'ltr')",
  )
  const intervals: Record<number, number> = { 0: 0, ...DEFAULT_INTERVALS, 1: box1Days * DAY, 100: 0 }
  if (box1Days >= 2) {
    intervals[2] = (box1Days + 1) * DAY
    intervals[3] = (box1Days + 2) * DAY
  }
  for (const [position, interval] of Object.entries(intervals)) {
    const percent = Number(position) === 100 ? 100 : Math.round((Number(position) / 7) * 100)
    await database.execute(
      "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, ?, 'move_to_first_box', '2026-01-01T00:00:00.000Z')",
      [`box-${position}`, Number(position), interval, percent],
    )
  }
  await database.execute(
    "INSERT INTO study_games (id, code, sort_order) VALUES ('1', 'review', 1), ('2', 'match', 2), ('3', 'guess', 3), ('4', 'recall', 4), ('5', 'fill', 5)",
  )
  return database
}

async function learnToBox1(sessions: StudySessionRepository, deckId: string, cardId: string, at: Date) {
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

describe('TodayScreen multi-pair, hidden decks, SRS intervals & exclusion', () => {
  let database: LiveSqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let sessions: StudySessionRepository

  beforeEach(async () => {
    clearReadCache()
    resetToasts()
    database = await createSeededDatabase()
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)
  })

  afterEach(() => {
    local.current = null
  })

  it('picks the top due pair excluding hidden roots and hidden subdecks, and picks reversed pair for learn', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * DAY)

    const ko1 = await decks.create(OWNER, { firstName: 'Hàn 1', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    for (const word of ['김치', '국수']) {
      const card = await cards.create(OWNER, { deckId: ko1.id, first: { text: word }, second: { text: `${word}-vi` } })
      await learnToBox1(sessions, ko1.id, card.id, twoDaysAgo)
    }

    const ko2 = await decks.create(OWNER, { firstName: 'Hàn 2', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const ko2Visible = await decks.create(OWNER, { firstName: 'Hàn 2 hiện', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: ko2.id })
    const ko2VisibleCard = await cards.create(OWNER, { deckId: ko2Visible.id, first: { text: '밥' }, second: { text: 'cơm' } })
    await learnToBox1(sessions, ko2Visible.id, ko2VisibleCard.id, twoDaysAgo)

    const ko2HiddenSub = await decks.create(OWNER, { firstName: 'Hàn 2 ẩn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: ko2.id })
    const ko2HiddenCard = await cards.create(OWNER, { deckId: ko2HiddenSub.id, first: { text: '물' }, second: { text: 'nước' } })
    await learnToBox1(sessions, ko2HiddenSub.id, ko2HiddenCard.id, twoDaysAgo)
    await decks.setHidden(ko2HiddenSub.id, true)

    const koHiddenRoot = await decks.create(OWNER, { firstName: 'Hàn gốc ẩn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    for (const word of ['차', '술']) {
      const card = await cards.create(OWNER, { deckId: koHiddenRoot.id, first: { text: word }, second: { text: `${word}-vi` } })
      await learnToBox1(sessions, koHiddenRoot.id, card.id, twoDaysAgo)
    }
    await decks.setHidden(koHiddenRoot.id, true)

    const en1 = await decks.create(OWNER, { firstName: 'Anh 1', secondName: '', firstLanguageId: 3, secondLanguageId: 2, parentId: null })
    const enCard = await cards.create(OWNER, { deckId: en1.id, first: { text: 'apple' }, second: { text: 'táo' } })
    await learnToBox1(sessions, en1.id, enCard.id, twoDaysAgo)

    const viKo = await decks.create(OWNER, { firstName: 'Việt Hàn', secondName: '', firstLanguageId: 2, secondLanguageId: 1, parentId: null })
    await cards.create(OWNER, { deckId: viKo.id, first: { text: 'xin chào' }, second: { text: '안녕' } })
    await cards.create(OWNER, { deckId: viKo.id, first: { text: 'cảm ơn' }, second: { text: '고마워' } })

    await renderWithRouter(<TodayScreen />, '/today')

    const reviewAllLink = await screen.findByRole('link', { name: 'Ôn 3 thẻ (KO → VI)' })
    expect(reviewAllLink).toHaveAttribute('href', '/decks/review?first=1&second=2')

    const learnAllLink = screen.getByRole('link', { name: 'Học 2 thẻ mới' })
    expect(learnAllLink).toHaveAttribute('href', '/decks/learn?first=2&second=1')

    const dueRegion = screen.getByRole('region', { name: 'Đến hạn ôn' })
    expect(within(dueRegion).getByText('Hàn 1')).toBeInTheDocument()
    expect(within(dueRegion).getByText('Hàn 2')).toBeInTheDocument()
    expect(within(dueRegion).getByText('Anh 1')).toBeInTheDocument()
    expect(within(dueRegion).queryByText('Hàn gốc ẩn')).not.toBeInTheDocument()

    const newRegion = screen.getByRole('region', { name: 'Thẻ mới' })
    expect(within(newRegion).getByText('Việt Hàn')).toBeInTheDocument()
  })

  it('updates due list immediately after SrsSettingsRepository.saveIntervals and ProgressMaintenanceRepository.setExcluded', async () => {
    database = await createSeededDatabase(2)
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)

    const thirtySixHoursAgo = new Date(Date.now() - 36 * 3_600_000)
    const deck = await decks.create(OWNER, { firstName: 'Hàn chờ ôn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const card = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    await learnToBox1(sessions, deck.id, card.id, thirtySixHoursAgo)

    await renderWithRouter(<TodayScreen />, '/today')
    expect(await screen.findByText('Hôm nay chưa có gì để học')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Đến hạn ôn' })).not.toBeInTheDocument()

    await act(async () => {
      await new SrsSettingsRepository(database).saveIntervals(DEFAULT_INTERVALS)
    })

    const dueRegion = await screen.findByRole('region', { name: 'Đến hạn ôn' })
    expect(within(dueRegion).getByText('Hàn chờ ôn')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ôn tất cả 1 thẻ' })).toBeInTheDocument()

    await act(async () => {
      await new ProgressMaintenanceRepository(database).setExcluded([card.id], true)
    })

    await waitFor(() => expect(screen.getByText('Hôm nay chưa có gì để học')).toBeInTheDocument())
    expect(screen.queryByRole('region', { name: 'Đến hạn ôn' })).not.toBeInTheDocument()
  })
})

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays } from 'date-fns/addDays'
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

import { StudyDayRepository } from '../data/study-day-repository'
import { StatsScreen } from './stats-screen'
import { StreakScreen } from './streak-screen'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const DAY = 86_400_000

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))

async function createSeededDatabase() {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute(
    "INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr'), ('3', 'en', 'English', 'ltr')",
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

async function advanceCardToBox(
  database: LiveSqliteTestDatabase,
  sessions: StudySessionRepository,
  deckId: string,
  cardId: string,
  targetReviewsAfterBox1: number,
  at: Date,
) {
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
  for (let index = 0; index < targetReviewsAfterBox1; index += 1) {
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'test-device', cardId, outcome: 'correct', now: at, countDay: false })
  }
}

async function recordDayActivity(
  database: LiveSqliteTestDatabase,
  pair: { firstLanguageId: number; secondLanguageId: number },
  at: Date,
  entries: readonly { cardId: string; kind: 'learn' | 'repeat'; correct: boolean; status: 'learning' | 'learned' | 'repeated' | null }[],
  studyMs: number,
) {
  const day = new StudyDayRepository()
  const context = { ownerId: OWNER, deviceId: 'test-device', now: at, ...pair }
  await database.writeTransaction(async (transaction) => {
    for (const entry of entries) await day.recordAnswer(transaction, context, entry)
    if (studyMs > 0) await day.addStudyTime(transaction, context, 'repeat', studyMs)
  })
}

describe('StatsScreen & StreakScreen period, multi-pair, mastery, streak & calendar matrix', () => {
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

  it('switches 1w/2w/4w/12w periods, filters by language pair, and updates 5-step mastery after progress & maintenance writes', async () => {
    const today = new Date()
    const tenDaysAgo = addDays(today, -10)
    const twentyDaysAgo = addDays(today, -20)
    const fortyDaysAgo = addDays(today, -40)

    const deckKo = await decks.create(OWNER, { firstName: 'Tiếng Hàn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const koCards = [
      await cards.create(OWNER, { deckId: deckKo.id, first: { text: '김치' }, second: { text: 'kim chi' } }),
      await cards.create(OWNER, { deckId: deckKo.id, first: { text: '국수' }, second: { text: 'mì sợi' } }),
      await cards.create(OWNER, { deckId: deckKo.id, first: { text: '밥' }, second: { text: 'cơm' } }),
      await cards.create(OWNER, { deckId: deckKo.id, first: { text: '물' }, second: { text: 'nước' } }),
    ]

    const deckEn = await decks.create(OWNER, { firstName: 'Tiếng Anh', secondName: '', firstLanguageId: 3, secondLanguageId: 2, parentId: null })
    const enCard = await cards.create(OWNER, { deckId: deckEn.id, first: { text: 'book' }, second: { text: 'sách' } })

    await recordDayActivity(
      database,
      { firstLanguageId: 1, secondLanguageId: 2 },
      today,
      [
        { cardId: koCards[0]!.id, kind: 'repeat', correct: true, status: 'learned' },
        { cardId: koCards[1]!.id, kind: 'repeat', correct: true, status: 'repeated' },
      ],
      2 * 60_000,
    )

    const { container } = await renderWithRouter(<StatsScreen />, '/stats')
    await screen.findByRole('heading', { name: 'Mức thuộc của 5 thẻ' })
    expect(screen.queryByRole('combobox', { name: 'Cặp ngôn ngữ' })).toBeNull()

    await act(async () => {
      await recordDayActivity(
        database,
        { firstLanguageId: 3, secondLanguageId: 2 },
        tenDaysAgo,
        [
          { cardId: enCard.id, kind: 'repeat', correct: true, status: 'learned' },
          { cardId: enCard.id, kind: 'repeat', correct: false, status: 'learning' },
        ],
        4 * 60_000,
      )
      await recordDayActivity(
        database,
        { firstLanguageId: 1, secondLanguageId: 2 },
        twentyDaysAgo,
        [
          { cardId: koCards[2]!.id, kind: 'repeat', correct: false, status: 'learning' },
          { cardId: koCards[3]!.id, kind: 'repeat', correct: false, status: 'learning' },
        ],
        3 * 60_000,
      )
      await recordDayActivity(
        database,
        { firstLanguageId: 1, secondLanguageId: 2 },
        fortyDaysAgo,
        [{ cardId: koCards[3]!.id, kind: 'repeat', correct: false, status: 'learning' }],
        60_000,
      )
    })

    await screen.findByRole('combobox', { name: 'Cặp ngôn ngữ' })
    const figures = container.querySelector('[data-part="stats"]')!
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('6 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('4')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('75')

    await userEvent.click(screen.getByRole('tab', { name: '1 tuần' }))
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('2 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('1')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('100')

    await userEvent.click(screen.getByRole('tab', { name: '4 tuần' }))
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('9 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('6')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('50')

    await userEvent.click(screen.getByRole('tab', { name: '12 tuần' }))
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('10 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('7')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('43')

    await userEvent.click(screen.getByRole('tab', { name: '2 tuần' }))
    await userEvent.click(screen.getByRole('combobox', { name: 'Cặp ngôn ngữ' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Korean – Vietnamese' }))
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('2 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('1')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('100')

    await userEvent.click(screen.getByRole('combobox', { name: 'Cặp ngôn ngữ' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Vietnamese – English' }))
    await waitFor(() => expect(figures.querySelector('[data-part="stats/stat"]')).toHaveTextContent('4 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('1')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('50')

    await act(async () => {
      await advanceCardToBox(database, sessions, deckKo.id, koCards[0]!.id, 3, today)
      await advanceCardToBox(database, sessions, deckKo.id, koCards[1]!.id, 4, today)
      await advanceCardToBox(database, sessions, deckKo.id, koCards[2]!.id, 7, today)
    })

    await waitFor(() => expect(screen.getByRole('listitem', { name: '5 nấc: 1 thẻ' })).toBeInTheDocument())
    expect(screen.getByRole('listitem', { name: '3 nấc: 1 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: '2 nấc: 1 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: '0 nấc: 2 thẻ' })).toBeInTheDocument()

    await act(async () => {
      await maintenance.setExcluded([koCards[3]!.id], true)
    })
    await screen.findByRole('heading', { name: 'Mức thuộc của 4 thẻ' })
    expect(screen.getByRole('listitem', { name: '0 nấc: 1 thẻ' })).toBeInTheDocument()

    await act(async () => {
      await maintenance.resetStatistics([deckKo.id])
    })
    await waitFor(() => expect(screen.getByRole('listitem', { name: '0 nấc: 4 thẻ' })).toBeInTheDocument())
  })

  it('keeps streak alive when studied yesterday without today', async () => {
    const yesterday = addDays(new Date(), -1)
    const deck = await decks.create(OWNER, { firstName: 'Bộ A', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const card = await cards.create(OWNER, { deckId: deck.id, first: { text: '가' }, second: { text: 'a' } })
    await recordDayActivity(
      database,
      { firstLanguageId: 1, secondLanguageId: 2 },
      yesterday,
      [
        { cardId: card.id, kind: 'learn', correct: true, status: 'learning' },
        { cardId: card.id, kind: 'repeat', correct: true, status: 'repeated' },
      ],
      3 * 60_000,
    )

    const { container } = await renderWithRouter(<StreakScreen />, '/stats/streak')
    await screen.findByText('Hôm nay chưa học')
    expect(container.querySelector('[data-part="stats/stat"]')).toHaveTextContent('1 ngày')
    expect(container.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('1 ngày')
  })

  it('breaks current streak after missed days while keeping longest run and shows past day details on click', async () => {
    const today = new Date()
    const deck = await decks.create(OWNER, { firstName: 'Bộ B', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const card = await cards.create(OWNER, { deckId: deck.id, first: { text: '나' }, second: { text: 'na' } })

    const fourDaysAgo = addDays(today, -4)
    const threeDaysAgo = addDays(today, -3)
    const missedDay = addDays(today, -2)

    await recordDayActivity(
      database,
      { firstLanguageId: 1, secondLanguageId: 2 },
      fourDaysAgo,
      [
        { cardId: card.id, kind: 'learn', correct: true, status: 'learning' },
        { cardId: card.id, kind: 'learn', correct: true, status: 'learning' },
        { cardId: card.id, kind: 'repeat', correct: false, status: 'learning' },
        { cardId: card.id, kind: 'repeat', correct: true, status: 'repeated' },
      ],
      7 * 60_000,
    )
    await recordDayActivity(
      database,
      { firstLanguageId: 1, secondLanguageId: 2 },
      threeDaysAgo,
      [{ cardId: card.id, kind: 'repeat', correct: true, status: 'repeated' }],
      2 * 60_000,
    )

    const { container } = await renderWithRouter(<StreakScreen />, '/stats/streak')
    await screen.findByText('Hôm nay chưa học')
    expect(container.querySelector('[data-part="stats/stat"]')).toHaveTextContent('0 ngày')
    expect(container.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('2 ngày')

    if (fourDaysAgo.getMonth() !== today.getMonth()) {
      await userEvent.click(screen.getByRole('button', { name: 'Tháng trước' }))
    }

    const studiedLabel = `${fourDaysAgo.getDate()}/${fourDaysAgo.getMonth() + 1}: đã học`
    await userEvent.click(await screen.findByRole('button', { name: studiedLabel }))
    const detail = container.querySelector('[data-part="day"]') as HTMLElement
    expect(within(detail).getByText('Lượt trả lời thẻ').nextElementSibling).toHaveTextContent('4')
    expect(within(detail).getByText('Phút học').nextElementSibling).toHaveTextContent('7')

    if (missedDay.getMonth() === fourDaysAgo.getMonth()) {
      const missedLabel = `${missedDay.getDate()}/${missedDay.getMonth() + 1}: không học`
      await userEvent.click(screen.getByRole('button', { name: missedLabel }))
      expect(within(detail).getByText('Không học ngày này')).toBeInTheDocument()
    }
  })
})

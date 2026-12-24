import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository, DeckRepository } from '@/features/catalogue'
import { recordReviewAnswer } from '@/features/review/data/review-session'
import { SrsSettingsRepository } from '@/features/srs'
import { StudySessionRepository } from '@/features/study'
import { SessionWriter } from '@/features/study/data/session-writer'
import { answerReview } from '@/features/study/domain/new-learning-session'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'

import { DeckDetailScreen } from './deck-detail-screen'
import { DeckListScreen } from './deck-list-screen'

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
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: OWNER } } } }),
}))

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

async function learnToBox1(
  sessions: StudySessionRepository,
  deckId: string,
  cardId: string,
  pair: { firstLanguageId: number; secondLanguageId: number },
  at: Date,
) {
  const session = await sessions.start(OWNER, deckId, [cardId], ['review'])
  const writer = new SessionWriter({
    repository: sessions,
    sessionId: session.id,
    ownerId: OWNER,
    dayStats: { deviceId: 'test-device', ...pair },
    clock: () => at,
    onError: (error) => {
      throw error
    },
  })
  const step = answerReview(session.state)
  await writer.saveAnswer({ state: step.state, passed: { cardId, step: 'review' }, answer: step.answer, finished: step.finished })
}

async function advanceToLearned(database: LiveSqliteTestDatabase, sessions: StudySessionRepository, deckId: string, cardId: string, at: Date) {
  await learnToBox1(sessions, deckId, cardId, { firstLanguageId: 1, secondLanguageId: 2 }, at)
  for (let step = 0; step < 7; step += 1) {
    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'test-device', cardId, outcome: 'correct', now: at, countDay: false })
  }
}

describe('DeckListScreen & DeckDetailScreen hierarchy, multi-pair & SRS intervals', () => {
  const matchMedia = window.matchMedia
  let database: LiveSqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let sessions: StudySessionRepository

  beforeEach(async () => {
    clearReadCache()
    resetToasts()
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    database = await createSeededDatabase()
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)
  })

  afterEach(() => {
    window.matchMedia = matchMedia
    local.current = null
  })

  function statFigure(label: string) {
    return screen.getByText(label).previousElementSibling!
  }

  it('aggregates 3-level hierarchy excluding hidden subdecks and updates on study, review, and visibility changes', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * DAY)
    const root = await decks.create(OWNER, { firstName: 'Bộ gốc', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const subA = await decks.create(OWNER, { firstName: 'Nhánh A', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: root.id })
    const leafA1 = await decks.create(OWNER, { firstName: 'Lá A1', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: subA.id })
    const subB = await decks.create(OWNER, { firstName: 'Nhánh B', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: root.id })

    const aNew1 = await cards.create(OWNER, { deckId: leafA1.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    await cards.create(OWNER, { deckId: leafA1.id, first: { text: '국수' }, second: { text: 'mì sợi' } })
    const aDue = await cards.create(OWNER, { deckId: leafA1.id, first: { text: '비빔밥' }, second: { text: 'cơm trộn' } })
    await learnToBox1(sessions, leafA1.id, aDue.id, { firstLanguageId: 1, secondLanguageId: 2 }, twoDaysAgo)

    await cards.create(OWNER, { deckId: subB.id, first: { text: '불고기' }, second: { text: 'thịt nướng' } })
    await cards.create(OWNER, { deckId: subB.id, first: { text: '떡볶이' }, second: { text: 'bánh gạo' } })
    const bDue = await cards.create(OWNER, { deckId: subB.id, first: { text: '갈비' }, second: { text: 'sườn nướng' } })
    await learnToBox1(sessions, subB.id, bDue.id, { firstLanguageId: 1, secondLanguageId: 2 }, twoDaysAgo)
    await decks.setHidden(subB.id, true)

    const listView = await renderWithRouter(<DeckListScreen />, '/decks')
    expect(await screen.findByRole('region', { name: '1 thẻ đến hạn' })).toHaveTextContent('Còn 2 thẻ mới chưa học')
    expect(screen.getByRole('link', { name: 'Bộ gốc' })).toHaveAccessibleDescription('1 bộ con · Đã thuộc 0%')
    expect(screen.getByText('1 cần ôn')).toBeInTheDocument()
    listView.unmount()

    await renderWithRouter(
      <DeckDetailScreen deckId={root.id} filter={null} sort="original" onViewChange={vi.fn()} onDeleted={vi.fn()} onLearn={vi.fn()} />,
      `/decks/${root.id}`,
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Bộ gốc' })).toBeInTheDocument()
    expect(statFigure('cần ôn')).toHaveTextContent('1')
    expect(statFigure('thẻ mới')).toHaveTextContent('2')

    await learnToBox1(sessions, leafA1.id, aNew1.id, { firstLanguageId: 1, secondLanguageId: 2 }, new Date())
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('1'))
    expect(statFigure('cần ôn')).toHaveTextContent('1')

    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'test-device', cardId: aDue.id, outcome: 'correct', now: new Date() })
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('0'))
    expect(screen.getByRole('link', { name: 'Học 1 thẻ mới' })).toBeInTheDocument()

    await decks.setHidden(subB.id, false)
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('1'))
    expect(statFigure('thẻ mới')).toHaveTextContent('3')

    await decks.setHidden(subB.id, true)
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('0'))
    expect(statFigure('thẻ mới')).toHaveTextContent('1')
  })

  it('filters multi-pair decks, reflects concurrent root sessions, status chips, and study-priority sort', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * DAY)
    const deckKo = await decks.create(OWNER, { firstName: 'Hàn cơ bản', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const ko1 = await cards.create(OWNER, { deckId: deckKo.id, first: { text: '사과' }, second: { text: 'táo' } })
    const ko2 = await cards.create(OWNER, { deckId: deckKo.id, first: { text: '배' }, second: { text: 'lê' } })

    const deckEn = await decks.create(OWNER, { firstName: 'Anh cơ bản', secondName: '', firstLanguageId: 3, secondLanguageId: 2, parentId: null })
    const en1 = await cards.create(OWNER, { deckId: deckEn.id, first: { text: 'apple' }, second: { text: 'táo' } })
    const en2 = await cards.create(OWNER, { deckId: deckEn.id, first: { text: 'pear' }, second: { text: 'lê' } })

    const deckViKo = await decks.create(OWNER, { firstName: 'Việt Hàn', secondName: '', firstLanguageId: 2, secondLanguageId: 1, parentId: null })
    const viDue = await cards.create(OWNER, { deckId: deckViKo.id, first: { text: 'xin chào' }, second: { text: '안녕' } })
    await learnToBox1(sessions, deckViKo.id, viDue.id, { firstLanguageId: 2, secondLanguageId: 1 }, twoDaysAgo)

    const deckDone = await decks.create(OWNER, { firstName: 'Đã thuộc xong', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const doneCard = await cards.create(OWNER, { deckId: deckDone.id, first: { text: '물' }, second: { text: 'nước' } })
    await advanceToLearned(database, sessions, deckDone.id, doneCard.id, twoDaysAgo)

    await sessions.start(OWNER, { firstLanguageId: 1, secondLanguageId: 2 }, [ko1.id, ko2.id])
    await sessions.start(OWNER, { firstLanguageId: 3, secondLanguageId: 2 }, [en1.id, en2.id])

    await renderWithRouter(<DeckListScreen />, '/decks')
    expect(await screen.findByRole('link', { name: 'Hàn cơ bản' })).toBeInTheDocument()

    const pairBar = screen.getByRole('group', { name: 'Cặp ngôn ngữ' })
    await userEvent.click(within(pairBar).getByRole('button', { name: 'KO → VI' }))
    expect(screen.getByRole('link', { name: 'Tiếp tục học' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
    expect(screen.queryByRole('link', { name: 'Anh cơ bản' })).not.toBeInTheDocument()

    await userEvent.click(within(pairBar).getByRole('button', { name: 'EN → VI' }))
    expect(screen.getByRole('link', { name: 'Tiếp tục học' })).toHaveAttribute('href', '/decks/learn?first=3&second=2')
    expect(screen.queryByRole('link', { name: 'Hàn cơ bản' })).not.toBeInTheDocument()

    await userEvent.click(within(pairBar).getByRole('button', { name: 'Mọi cặp' }))
    const filterBar = screen.getByRole('group', { name: 'Lọc bộ thẻ' })
    await userEvent.click(within(filterBar).getByRole('button', { name: /Cần ôn/ }))
    expect(screen.getByRole('link', { name: 'Việt Hàn' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Hàn cơ bản' })).not.toBeInTheDocument()

    await userEvent.click(within(filterBar).getByRole('button', { name: /^Mới/ }))
    expect(screen.getByRole('link', { name: 'Hàn cơ bản' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Anh cơ bản' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Việt Hàn' })).not.toBeInTheDocument()

    await userEvent.click(within(filterBar).getByRole('button', { name: /Đã thuộc/ }))
    expect(screen.getByRole('link', { name: 'Đã thuộc xong' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Hàn cơ bản' })).not.toBeInTheDocument()

    await userEvent.click(within(filterBar).getByRole('button', { name: 'Tất cả' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tên A → Z' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Cần học trước' }))

    const deckNames = within(screen.getByRole('list', { name: 'Danh sách bộ thẻ' }))
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label'))
    expect(deckNames[0]).toBe('Việt Hàn')
    expect(deckNames.at(-1)).toBe('Đã thuộc xong')

    await recordReviewAnswer(database, { ownerId: OWNER, deviceId: 'test-device', cardId: viDue.id, outcome: 'correct', now: new Date() })
    const resumeButton = await screen.findByRole('button', { name: 'Tiếp tục học' })
    await userEvent.click(resumeButton)
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: 'KO → VI · 2' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
    expect(within(menu).getByRole('menuitem', { name: 'EN → VI · 2' })).toHaveAttribute('href', '/decks/learn?first=3&second=2')
  })

  it('updates DeckDetailScreen due state immediately when SrsSettingsRepository.saveIntervals shortens Box 1 interval', async () => {
    database = await createSeededDatabase(2)
    local.current = database
    decks = new DeckRepository(database)
    cards = new CardRepository(database)
    sessions = new StudySessionRepository(database)

    const thirtySixHoursAgo = new Date(Date.now() - 36 * 3_600_000)
    const deck = await decks.create(OWNER, { firstName: 'Khoảng ôn', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const card = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    await learnToBox1(sessions, deck.id, card.id, { firstLanguageId: 1, secondLanguageId: 2 }, thirtySixHoursAgo)

    await renderWithRouter(
      <DeckDetailScreen deckId={deck.id} filter={null} sort="original" onViewChange={vi.fn()} onDeleted={vi.fn()} onLearn={vi.fn()} />,
      `/decks/${deck.id}`,
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Khoảng ôn' })).toBeInTheDocument()
    expect(statFigure('cần ôn')).toHaveTextContent('0')
    expect(await screen.findByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Hộp 1')
    expect(screen.queryByRole('link', { name: /Ôn tập/ })).not.toBeInTheDocument()

    await new SrsSettingsRepository(database).saveIntervals(DEFAULT_INTERVALS)
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('1'))
    expect(screen.getByRole('link', { name: 'Ôn tập 1 thẻ' })).toHaveAttribute('href', `/decks/${deck.id}/review`)
    expect(screen.getByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Đến hạn')
  })
})

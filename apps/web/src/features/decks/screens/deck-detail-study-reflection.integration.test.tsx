import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardRepository, DeckRepository, type DeckCardFilter } from '@/features/catalogue'
import { ProgressMaintenanceRepository, ReviewRepository } from '@/features/srs'
import { StudySessionRepository } from '@/features/study'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'

import { DeckDetailScreen } from './deck-detail-screen'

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

describe('DeckDetailScreen DB -> UI study, SRS, maintenance & card edit reflection', () => {
  const matchMedia = window.matchMedia
  let database: LiveSqliteTestDatabase
  let decks: DeckRepository
  let cards: CardRepository
  let sessions: StudySessionRepository
  let reviews: ReviewRepository
  let maintenance: ProgressMaintenanceRepository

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
    maintenance = new ProgressMaintenanceRepository(database)
  })

  afterEach(() => {
    window.matchMedia = matchMedia
    local.current = null
  })

  function TestToasts() {
    const toasts = useToasts()
    return (
      <>
        {toasts.map((item) => (
          <div key={item.id} role="status">
            <span>{item.title}</span>
            {item.actionProps === undefined ? null : (
              <button type="button" onClick={item.actionProps.onClick}>
                {item.actionProps.children}
              </button>
            )}
          </div>
        ))}
      </>
    )
  }

  async function renderDetail(deckId: string, filter: DeckCardFilter | null = null) {
    return renderWithRouter(
      <>
        <DeckDetailScreen deckId={deckId} filter={filter} sort="original" onViewChange={vi.fn()} onDeleted={vi.fn()} onLearn={vi.fn()} />
        <TestToasts />
      </>,
      `/decks/${deckId}`,
    )
  }

  function statFigure(label: string) {
    return screen.getByText(label).previousElementSibling!
  }

  it('reflects resumable session progress dialog and clearing session back to Học mới', async () => {
    const deck = await decks.create(OWNER, { firstName: 'Món ăn Hàn Quốc', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const c1 = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    const c2 = await cards.create(OWNER, { deckId: deck.id, first: { text: '국수' }, second: { text: 'mì sợi' } })

    await renderDetail(deck.id)

    expect(await screen.findByRole('heading', { level: 1, name: 'Món ăn Hàn Quốc' })).toBeInTheDocument()
    expect(statFigure('thẻ mới')).toHaveTextContent('2')
    expect(statFigure('cần ôn')).toHaveTextContent('0')
    expect(screen.getByRole('link', { name: 'Học 2 thẻ mới' })).toHaveAttribute('href', `/decks/${deck.id}/learn`)
    expect(await screen.findByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Mới')

    const session = await sessions.start(OWNER, deck.id, [c1.id, c2.id])
    await sessions.save(session.id, {
      ...session.state,
      currentStep: 'guess',
      position: 0,
      results: {
        review: { [c1.id]: 'correct', [c2.id]: 'correct' },
        match: { [c1.id]: 'correct', [c2.id]: 'correct' },
      },
    })

    const resumeButton = await screen.findByRole('button', { name: 'Tiếp tục học' })
    await userEvent.click(resumeButton)

    const dialog = await screen.findByRole('dialog', { name: 'Tiếp tục phiên học?' })
    expect(dialog).toHaveTextContent('40%')
    expect(within(dialog).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40')

    await userEvent.keyboard('{Escape}')
    await sessions.complete(session.id, session.state)
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()
  })

  it('updates counts, due status, mastery steps, maintenance actions, and edited card texts from DB writes', async () => {
    const deck = await decks.create(OWNER, { firstName: 'Từ vựng', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    const c1 = await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    const c2 = await cards.create(OWNER, { deckId: deck.id, first: { text: '국수' }, second: { text: 'mì sợi' } })

    await renderDetail(deck.id)
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /김치/ })).toBeInTheDocument()

    const nowIso = new Date().toISOString()
    for (const gameId of ['1', '2', '3', '4', '5']) {
      await database.execute(
        'INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [`cg-${gameId}`, OWNER, c1.id, gameId, nowIso, nowIso],
      )
    }
    await database.execute("UPDATE card_progress SET box_id = 'box-1', attempt_count = 1, success_count = 1, last_answered_at = ?, updated_at = ? WHERE id = ?", [nowIso, nowIso, c1.id])

    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('1'))
    expect(screen.getByRole('link', { name: 'Học 1 thẻ mới' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Hộp 1')
    expect(within(screen.getByRole('link', { name: /김치/ })).getByRole('img', { name: 'Mức thuộc 0 nấc' })).toBeInTheDocument()

    const twoDaysAgo = new Date(Date.now() - 2 * DAY).toISOString()
    await database.execute('UPDATE card_progress SET last_answered_at = ? WHERE id = ?', [twoDaysAgo, c1.id])
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('1'))
    expect(screen.getByRole('link', { name: 'Ôn tập 1 thẻ' })).toHaveAttribute('href', `/decks/${deck.id}/review`)
    expect(screen.getByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Đến hạn')

    await database.writeTransaction((transaction) => reviews.recordAnswer(transaction, { ownerId: OWNER, cardId: c1.id, outcome: 'correct', now: new Date() }))
    await waitFor(() => expect(statFigure('cần ôn')).toHaveTextContent('0'))
    expect(screen.getByRole('link', { name: 'Học 1 thẻ mới' })).toBeInTheDocument()
    const c1RowAfterReview = screen.getByRole('link', { name: /김치/ })
    expect(c1RowAfterReview).toHaveAccessibleDescription('Hộp 2')
    expect(within(c1RowAfterReview).getByRole('img', { name: 'Mức thuộc 1 nấc' })).toBeInTheDocument()

    await maintenance.setExcluded([c2.id], true)
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('0'))
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Đã ẩn')

    await maintenance.setExcluded([c2.id], false)
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('1'))
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Mới')

    await maintenance.relearnDeck([deck.id])
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('2'))
    expect(screen.getByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Mới')
    expect(within(screen.getByRole('link', { name: /김치/ })).getByRole('img', { name: 'Mức thuộc 0 nấc' })).toBeInTheDocument()

    await database.execute("UPDATE card_progress SET box_id = 'box-100', attempt_count = 3, success_count = 3, last_answered_at = ? WHERE id = ?", [nowIso, c1.id])
    await waitFor(() => expect(statFigure('đã thuộc')).toHaveTextContent('1'))
    expect(screen.getByText('Đã thuộc 50%, 1 trên 2 thẻ')).toBeInTheDocument()

    await maintenance.resetStatistics([deck.id])
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('2'))
    expect(statFigure('cần ôn')).toHaveTextContent('0')
    expect(statFigure('đã thuộc')).toHaveTextContent('0')
    expect(screen.getByText('Đã thuộc 0%, 0 trên 2 thẻ')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /김치/ })).toHaveAccessibleDescription('Mới')
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Mới')

    await cards.update(c1.id, {
      deckId: deck.id,
      partOfSpeechId: null,
      first: { text: '불고기', transcription: 'bulgogi', example: null, note: null, genderIds: [] },
      second: { text: 'thịt nướng', transcription: null, example: null, note: null, genderIds: [] },
    })
    const cardList = screen.getByRole('list', { name: 'Thẻ trong bộ' })
    expect(await within(cardList).findByText('불고기')).toBeInTheDocument()
    expect(within(cardList).getByText('bulgogi')).toBeInTheDocument()
    expect(within(cardList).getByText('thịt nướng')).toBeInTheDocument()
    expect(within(cardList).queryByText('김치')).not.toBeInTheDocument()
  })

  it('hides and restores a card directly from the list with an undo toast and filters hidden cards', async () => {
    const deck = await decks.create(OWNER, { firstName: 'Từ vựng', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
    await cards.create(OWNER, { deckId: deck.id, first: { text: '김치' }, second: { text: 'kim chi' } })
    await cards.create(OWNER, { deckId: deck.id, first: { text: '국수' }, second: { text: 'mì sợi' } })

    const { unmount } = await renderDetail(deck.id)
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toBeInTheDocument()

    await userEvent.click(await screen.findByRole('button', { name: 'Ẩn thẻ: 국수' }))
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('1'))
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Đã ẩn')
    expect(screen.getByRole('button', { name: 'Hiện lại thẻ: 국수' })).toHaveAttribute('aria-pressed', 'true')

    const undo = await screen.findByRole('button', { name: 'Hoàn tác' })
    await userEvent.click(undo)
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('2'))
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Mới')

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn thẻ: 국수' }))
    await waitFor(() => expect(statFigure('thẻ mới')).toHaveTextContent('1'))
    unmount()

    await renderDetail(deck.id, 'excluded')
    expect(await screen.findByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Đã ẩn')
    expect(screen.queryByRole('link', { name: /김치/ })).not.toBeInTheDocument()
  })
})

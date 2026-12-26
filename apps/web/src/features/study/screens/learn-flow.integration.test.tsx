import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference, type PreferenceKey } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { TestToasts } from '../../../../tests/toast'
import { LearnScreen } from './learn-screen'

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))
vi.mock('../hooks/use-wake-lock', () => ({ useWakeLock: () => undefined }))

const OWNER = 'owner-1'
const DECK_A = '00000000-0000-4000-8000-00000000d001'
const DECK_B = '00000000-0000-4000-8000-00000000d002'
const DECK_HIDDEN = '00000000-0000-4000-8000-00000000d003'
const CARD_1 = '00000000-0000-4000-8000-00000000c001'
const CARD_2 = '00000000-0000-4000-8000-00000000c002'
const CARD_3 = '00000000-0000-4000-8000-00000000c003'
const CARD_4 = '00000000-0000-4000-8000-00000000c004'
const STAMP = '2026-01-01T00:00:00.000Z'
const ALL_GAMES = ['review', 'match', 'guess', 'recall', 'fill'] as const

interface SeedCard {
  id: string
  deckId: string
  first: string
  second: string
  createdAt: string
  excluded?: boolean
}

async function seedWorld(options: { enabledGames?: readonly string[]; skipForgetHint?: boolean; decks?: readonly { id: string; name: string; hidden?: boolean; createdAt?: string }[]; cards?: readonly SeedCard[] } = {}) {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  for (const [index, code] of ALL_GAMES.entries()) {
    const id = index + 1
    await database.execute('INSERT INTO study_games (id, code, sort_order, is_real_game) VALUES (?, ?, ?, ?)', [String(id), code, id, code === 'review' ? 0 : 1])
    const enabled = options.enabledGames === undefined || options.enabledGames.includes(code) ? 1 : 0
    await database.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [`gs-${id}`, OWNER, id, enabled, STAMP, STAMP])
  }
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    const interval = position === 1 ? 2 * 86_400_000 : position === 0 || position === 100 ? 0 : position * 86_400_000
    await database.execute(
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)",
      [`box-${index}`, OWNER, position, interval, index * 12, STAMP, STAMP],
    )
  }
  await database.execute('INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, 0, 10, ?, ?)', [OWNER, OWNER, STAMP, STAMP])
  const hints: PreferenceKey[] = ['game.review.swipe_hint_seen', 'game.speech_rate_hint_seen', 'game.recall_hint_seen', 'game.fill_right_hint_seen', ...(options.skipForgetHint ? [] : (['game.forget_hint_seen'] as const))]
  for (const key of hints) {
    await savePreference(database, OWNER, key, true)
  }
  const decks = options.decks ?? [{ id: DECK_A, name: 'Món ăn' }]
  for (const deck of decks) {
    const at = deck.createdAt ?? STAMP
    await database.execute("INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, '', ?, ?, ?)", [deck.id, OWNER, deck.name, deck.hidden ? 1 : 0, at, at])
  }
  const cards = options.cards ?? [
    { id: CARD_1, deckId: DECK_A, first: '비빔밥', second: 'cơm trộn', createdAt: '2026-01-01T00:00:01.000Z' },
    { id: CARD_2, deckId: DECK_A, first: '김치', second: 'kim chi', createdAt: '2026-01-01T00:00:02.000Z' },
  ]
  for (const card of cards) {
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [card.id, OWNER, card.deckId, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${card.id}-1`, OWNER, card.id, card.first, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${card.id}-2`, OWNER, card.id, card.second, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, 'box-0', 0, 0, ?, ?, ?, ?)", [card.id, OWNER, card.excluded ? 1 : 0, STAMP, card.createdAt, card.createdAt])
  }
  return database
}

function progressValue(): string | null {
  return screen.getByRole('progressbar', { name: 'Tiến độ phiên học' }).getAttribute('aria-valuenow')
}

describe('LearnScreen integration (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it('plays through all 5 games, updates progress %, shows Box 1 schedule, and persists SRS & day stats', { timeout: 20_000 }, async () => {
    const database = await seedWorld()
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    expect(progressValue()).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('김치')).toBeInTheDocument()
    expect(progressValue()).toBe('10')
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))

    expect(await screen.findByRole('heading', { name: 'Ghép từ với nghĩa' })).toBeInTheDocument()
    expect(progressValue()).toBe('20')
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'cơm trộn' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '비빔밥' })).not.toBeInTheDocument(), { timeout: 3000 })
    expect(progressValue()).toBe('30')
    fireEvent.click(screen.getByRole('button', { name: '김치' }))
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))

    expect(await screen.findByRole('list', { name: 'Các đáp án' }, { timeout: 3000 })).toBeInTheDocument()
    expect(progressValue()).toBe('40')
    for (const expected of ['50', '60']) {
      const meaning = screen.queryByText('비빔밥') ? 'cơm trộn' : 'kim chi'
      fireEvent.click(screen.getByRole('button', { name: new RegExp(meaning) }))
      expect(progressValue()).toBe(expected)
      await waitFor(() => expect(screen.queryByText('Đúng rồi')).not.toBeInTheDocument(), { timeout: 3000 })
    }

    expect(await screen.findByRole('button', { name: 'Hiện đáp án' })).toBeInTheDocument()
    expect(progressValue()).toBe('60')
    for (const expected of ['70', '80']) {
      fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
      fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
      expect(progressValue()).toBe(expected)
    }

    expect(await screen.findByLabelText('Câu trả lời của bạn')).toBeInTheDocument()
    expect(progressValue()).toBe('80')
    for (const expected of ['90', '100']) {
      const word = screen.queryByText('cơm trộn') ? '비빔밥' : '김치'
      fireEvent.change(await screen.findByLabelText('Câu trả lời của bạn'), { target: { value: word } })
      fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
      expect(progressValue()).toBe(expected)
      await waitFor(() => expect(screen.queryByText('Đúng rồi')).not.toBeInTheDocument(), { timeout: 3000 })
    }

    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText(/Lần ôn đầu sau 2 ngày\./)).toBeInTheDocument()
    expect(screen.getByText('Không sai thẻ nào')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Các ngày của tuần này' })).toBeInTheDocument()

    await waitFor(async () => {
      const progress = await database.getAll<{ id: string; box_id: string; attempt_count: number; success_count: number }>('SELECT id, box_id, attempt_count, success_count FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-1', attempt_count: 1, success_count: 1 },
        { id: CARD_2, box_id: 'box-1', attempt_count: 1, success_count: 1 },
      ])
      const completed = await database.getAll<{ card_id: string; total: number }>('SELECT card_id, COUNT(*) AS total FROM card_completed_games GROUP BY card_id ORDER BY card_id')
      expect(completed).toEqual([
        { card_id: CARD_1, total: 5 },
        { card_id: CARD_2, total: 5 },
      ])
      const sessions = await database.getAll<{ status: string }>('SELECT status FROM study_sessions')
      expect(sessions).toEqual([{ status: 'completed' }])
      const dayCards = await database.getAll<{ card_id: string; status: string }>('SELECT card_id, status FROM study_day_cards ORDER BY card_id')
      expect(dayCards).toEqual([
        { card_id: CARD_1, status: 'learning' },
        { card_id: CARD_2, status: 'learning' },
      ])
      const pairStats = await database.getAll<{ right_count: number }>('SELECT right_count FROM study_day_pair_stats')
      expect(pairStats[0]?.right_count).toBeGreaterThan(0)
    })
  })

  it('queues retried Fill cards for replay and resets forgotten cards via ForgetDialog', { timeout: 15_000 }, async () => {
    const database = await seedWorld({ enabledGames: ['fill'], skipForgetHint: true })
    await database.execute('INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)', ['cg-1', OWNER, CARD_2, STAMP, STAMP])
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '김치' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('Chưa khớp với đáp án')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))

    expect(await screen.findByText('kim chi', {}, { timeout: 3000 })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tôi quên từ này' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Quên hẳn từ này?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quên từ này' }))

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))

    expect(await screen.findByText('Xong lượt học, 1 thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByText('Không sai thẻ nào')).not.toBeInTheDocument()
    await waitFor(async () => {
      const progress = await database.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-1' },
        { id: CARD_2, box_id: 'box-0' },
      ])
      expect(await database.getAll('SELECT id FROM card_completed_games WHERE card_id = ?', [CARD_2])).toEqual([])
      expect(await database.getAll<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'game.forget_hint_seen'")).toEqual([{ value: 'true' }])
      const stats = await database.getAll<{ right_count: number; wrong_count: number }>('SELECT right_count, wrong_count FROM study_day_pair_stats')
      expect(stats).toEqual([{ right_count: 2, wrong_count: 0 }])
    })
  })

  it('shows SessionResumeDialog with % progress, supports Tiếp tục and Bắt đầu lại', async () => {
    const database = await seedWorld()
    local.current = database
    const first = await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('김치')).toBeInTheDocument()
    await waitFor(async () => {
      const row = await database.getOptional<{ state: string }>('SELECT state FROM study_sessions')
      expect(row?.state).toContain(CARD_1)
    })
    first.unmount()

    const second = await renderWithRouter(<LearnScreen scope={DECK_A} />)
    const resumeDialog = await screen.findByRole('alertdialog', { name: 'Tiếp tục phiên học?' })
    expect(within(resumeDialog).getByText(/10%/)).toBeInTheDocument()
    fireEvent.click(within(resumeDialog).getByRole('button', { name: 'Tiếp tục' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByText('김치')).toBeInTheDocument()
    expect(progressValue()).toBe('10')
    second.unmount()

    await renderWithRouter(<LearnScreen scope={DECK_A} />)
    const restartDialog = await screen.findByRole('alertdialog', { name: 'Tiếp tục phiên học?' })
    fireEvent.click(within(restartDialog).getByRole('button', { name: 'Bắt đầu lại' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    expect(progressValue()).toBe('0')
  })

  it('learns only eligible cards from visible root decks when scope is a language pair', { timeout: 10_000 }, async () => {
    const database = await seedWorld({
      enabledGames: ['review'],
      decks: [
        { id: DECK_A, name: 'Gốc 1', createdAt: '2026-01-01T00:00:01.000Z' },
        { id: DECK_B, name: 'Gốc 2', createdAt: '2026-01-01T00:00:02.000Z' },
        { id: DECK_HIDDEN, name: 'Gốc ẩn', hidden: true, createdAt: '2026-01-01T00:00:03.000Z' },
      ],
      cards: [
        { id: CARD_1, deckId: DECK_A, first: '사과', second: 'táo', createdAt: '2026-01-01T00:00:01.000Z' },
        { id: CARD_2, deckId: DECK_A, first: '바나나', second: 'chuối', createdAt: '2026-01-01T00:00:02.000Z', excluded: true },
        { id: CARD_3, deckId: DECK_B, first: '포도', second: 'nho', createdAt: '2026-01-01T00:00:03.000Z' },
        { id: CARD_4, deckId: DECK_HIDDEN, first: '수박', second: 'dưa hấu', createdAt: '2026-01-01T00:00:04.000Z' },
      ],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={{ firstLanguageId: 1, secondLanguageId: 2 }} />)

    expect(await screen.findByText('Thẻ mới 1 trên 2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Học mới' })).toBeInTheDocument()
    expect(screen.getByText('사과')).toBeInTheDocument()
    expect(screen.queryByText('바나나')).not.toBeInTheDocument()
    expect(screen.queryByText('수박')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('Thẻ mới 2 trên 2')).toBeInTheDocument()
    expect(screen.getByText('포도')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))

    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
    await waitFor(async () => {
      const boxes = await database.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(boxes).toEqual([
        { id: CARD_1, box_id: 'box-1' },
        { id: CARD_2, box_id: 'box-0' },
        { id: CARD_3, box_id: 'box-1' },
        { id: CARD_4, box_id: 'box-0' },
      ])
    })
  })

  it('edits the current card via pencil and hides/unhides via menu + toast undo', async () => {
    const database = await seedWorld()
    local.current = database
    await renderWithRouter(
      <>
        <TestToasts />
        <LearnScreen scope={DECK_A} />
      </>,
    )

    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sửa thẻ' }))
    const editDialog = await screen.findByRole('dialog', { name: 'Sửa thẻ' })
    fireEvent.change(within(editDialog).getByLabelText('Tiếng Hàn'), { target: { value: '돌솥비빔밥' } })
    fireEvent.change(within(editDialog).getByLabelText('Tiếng Việt'), { target: { value: 'cơm trộn thố đá' } })
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('돌솥비빔밥')).toBeInTheDocument()
    expect(screen.getByText('cơm trộn thố đá')).toBeInTheDocument()
    expect(progressValue()).toBe('10')

    await waitFor(async () => {
      const sides = await database.getAll<{ side: string; text: string }>('SELECT side, text FROM card_sides WHERE card_id = ? ORDER BY side', [CARD_1])
      expect(sides).toEqual([
        { side: 'first', text: '돌솥비빔밥' },
        { side: 'second', text: 'cơm trộn thố đá' },
      ])
    })

    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const menuSheet = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    fireEvent.click(within(menuSheet).getByRole('button', { name: 'Ẩn từ' }))

    expect(await screen.findByText('Đã ẩn từ khỏi ôn tập')).toBeInTheDocument()
    await waitFor(async () => {
      const row = await database.getOptional<{ is_excluded: number }>('SELECT is_excluded FROM card_progress WHERE id = ?', [CARD_1])
      expect(row?.is_excluded).toBe(1)
    })

    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }))
    await waitFor(async () => {
      const row = await database.getOptional<{ is_excluded: number }>('SELECT is_excluded FROM card_progress WHERE id = ?', [CARD_1])
      expect(row?.is_excluded).toBe(0)
    })
  })
})

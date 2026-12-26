import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference, type PreferenceKey } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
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
const STAMP = '2026-01-01T00:00:00.000Z'
const ALL_GAMES = ['review', 'match', 'guess', 'recall', 'fill'] as const

const cid = (n: number) => `00000000-0000-4000-8000-00000000c00${n}`

interface SeedCard {
  id: string
  first: string
  second: string
  createdAt: string
  noProgress?: boolean
}

async function seedWorld(options: {
  enabledGames: readonly string[]
  omitHints?: readonly PreferenceKey[]
  firstLang?: number
  secondLang?: number
  cards: readonly SeedCard[]
}) {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr'), ('3', 'en', 'English', 'ltr')")
  for (const [index, code] of ALL_GAMES.entries()) {
    const id = index + 1
    await database.execute('INSERT INTO study_games (id, code, sort_order, is_real_game) VALUES (?, ?, ?, ?)', [String(id), code, id, code === 'review' ? 0 : 1])
    await database.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
      `gs-${id}`, OWNER, id, options.enabledGames.includes(code) ? 1 : 0, STAMP, STAMP,
    ])
  }
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    const interval = position === 1 ? 2 * 86_400_000 : position === 0 || position === 100 ? 0 : position * 86_400_000
    await database.execute(
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)",
      [`box-${index}`, OWNER, position, interval, index * 12, STAMP, STAMP],
    )
  }
  await database.execute('INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, 0, 10, ?, ?)', [OWNER, OWNER, STAMP, STAMP])
  const omitted = new Set(options.omitHints ?? [])
  const hints: PreferenceKey[] = ['game.review.swipe_hint_seen', 'game.speech_rate_hint_seen', 'game.recall_hint_seen', 'game.fill_right_hint_seen', 'game.forget_hint_seen']
  for (const key of hints) {
    if (!omitted.has(key)) await savePreference(database, OWNER, key, true)
  }
  await database.execute('INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)', [
    DECK_A, OWNER, options.firstLang ?? 1, options.secondLang ?? 2, 'Bộ biên', '', STAMP, STAMP,
  ])
  for (const card of options.cards) {
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [card.id, OWNER, DECK_A, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${card.id}-1`, OWNER, card.id, card.first, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${card.id}-2`, OWNER, card.id, card.second, card.createdAt, card.createdAt])
    if (!card.noProgress) {
      await database.execute("INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, 'box-0', 0, 0, 0, ?, ?, ?)", [card.id, OWNER, STAMP, card.createdAt, card.createdAt])
    }
  }
  return database
}

function makeCards(count: number): SeedCard[] {
  return Array.from({ length: count }, (_, i) => ({
    id: cid(i + 1),
    first: `word-${i + 1}`,
    second: `nghĩa-${i + 1}`,
    createdAt: `2026-01-01T00:00:0${i + 1}.000Z`,
  }))
}

async function seedSnapshot(database: LiveSqliteTestDatabase, state: Record<string, unknown>) {
  await database.execute(
    "INSERT INTO study_sessions (id, owner_id, study_mode, status, state_schema_version, state, revision, started_at, updated_at) VALUES (?, ?, 'new_learning', 'active', 4, ?, 1, ?, ?)",
    ['00000000-0000-4000-8000-00000000s001', OWNER, JSON.stringify(state), STAMP, STAMP],
  )
}

describe('LearnScreen edge cases (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it('inserts card_progress at box-1 when a new card had no card_progress row (BR-SRS-037)', async () => {
    const database = await seedWorld({
      enabledGames: ['review'],
      cards: [{ id: cid(1), first: '신규', second: 'mới chưa có dòng', createdAt: STAMP, noProgress: true }],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('신규')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()

    await waitFor(async () => {
      const rows = await database.getAll<{ id: string; box_id: string; attempt_count: number; success_count: number; is_excluded: number }>(
        'SELECT id, box_id, attempt_count, success_count, is_excluded FROM card_progress',
      )
      expect(rows).toEqual([{ id: cid(1), box_id: 'box-1', attempt_count: 1, success_count: 1, is_excluded: 0 }])
    })
  })

  it('resumes Review padded to 5 cards and records card_completed_games only for unpassed cards', { timeout: 10_000 }, async () => {
    const cards = makeCards(5)
    const database = await seedWorld({ enabledGames: ['review', 'fill'], cards })
    await seedSnapshot(database, {
      deckId: DECK_A,
      languagePair: null,
      queue: cards.map((c) => c.id),
      steps: ['review', 'fill'],
      currentStep: 'review',
      position: 2,
      replayQueue: [],
      replaying: false,
      pending: null,
      results: { review: { [cid(1)]: 'correct', [cid(2)]: 'correct' } },
      learned: [],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} resumeChoice="continue" />)

    for (const [page, word] of ['word-3', 'word-4', 'word-5', 'word-1', 'word-2'].entries()) {
      expect(await screen.findByText(`Thẻ mới ${page + 1} trên 5`)).toBeInTheDocument()
      expect(screen.getByText(word)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    }

    expect(await screen.findByLabelText('Câu trả lời của bạn')).toBeInTheDocument()
    await waitFor(async () => {
      const completed = await database.getAll<{ card_id: string }>('SELECT card_id FROM card_completed_games ORDER BY card_id')
      expect(completed.map((r) => r.card_id)).toEqual([cid(3), cid(4), cid(5)])
    })
  })

  it('resumes Match with >5 cards keeping matched pairs in block 1 then moving to block 2', { timeout: 15_000 }, async () => {
    const cards = makeCards(6)
    const database = await seedWorld({ enabledGames: ['match', 'recall'], cards })
    await seedSnapshot(database, {
      deckId: DECK_A,
      languagePair: null,
      queue: cards.map((c) => c.id),
      steps: ['match', 'recall'],
      currentStep: 'match',
      position: 0,
      replayQueue: [],
      replaying: false,
      pending: null,
      results: { match: { [cid(1)]: 'correct', [cid(2)]: 'correct' } },
      learned: [],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} resumeChoice="continue" />)

    expect(await screen.findByText('Lượt 1 trên 2, đã ghép 2 trên 5 cặp')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'word-1' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'word-2' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'word-6' })).not.toBeInTheDocument()

    for (const n of [3, 4, 5]) {
      fireEvent.click(screen.getByRole('button', { name: `word-${n}` }))
      fireEvent.click(screen.getByRole('button', { name: `nghĩa-${n}` }))
      await waitFor(() => expect(screen.queryByRole('button', { name: `word-${n}` })).not.toBeInTheDocument(), { timeout: 3000 })
    }

    expect(await screen.findByText('Lượt 2 trên 2, đã ghép 0 trên 1 cặp', {}, { timeout: 3000 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'word-6' }))
    fireEvent.click(screen.getByRole('button', { name: 'nghĩa-6' }))
    expect(await screen.findByRole('button', { name: 'Hiện đáp án' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('handles Fill Vietnamese diacritics, FillRightDialog first-run checkbox, and reveal -> retry replayQueue', { timeout: 15_000 }, async () => {
    const database = await seedWorld({
      enabledGames: ['fill'],
      omitHints: ['game.fill_right_hint_seen'],
      firstLang: 2,
      secondLang: 3,
      cards: [
        { id: cid(1), first: 'má', second: 'cheek', createdAt: '2026-01-01T00:00:01.000Z' },
        { id: cid(2), first: 'cá', second: 'fish', createdAt: '2026-01-01T00:00:02.000Z' },
      ],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('cheek')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 30))
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'ma' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('Chưa khớp với đáp án')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tôi đúng' }))
    const firstDialog = await screen.findByRole('alertdialog', { name: 'Tính câu này là đúng?' })
    fireEvent.click(within(firstDialog).getByRole('button', { name: 'Huỷ' }))
    expect(screen.getByText('Chưa khớp với đáp án')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tôi đúng' }))
    const secondDialog = await screen.findByRole('alertdialog', { name: 'Tính câu này là đúng?' })
    fireEvent.click(within(secondDialog).getByRole('checkbox', { name: 'Không hiện lại' }))
    fireEvent.click(within(secondDialog).getByRole('button', { name: 'Tính là đúng' }))

    expect(await screen.findByText('fish')).toBeInTheDocument()
    await waitFor(async () => {
      const pref = await database.getOptional<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'game.fill_right_hint_seen'")
      expect(pref?.value).toBe('true')
    })

    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'ca' } })
    fireEvent.click(screen.getByRole('button', { name: 'Trợ giúp' }))
    expect(await screen.findByText('cá')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(screen.getByText('fish')).toBeInTheDocument()
    await waitFor(async () => {
      const row = await database.getOptional<{ state: string }>('SELECT state FROM study_sessions')
      expect(JSON.parse(row?.state ?? '{}').replayQueue).toEqual([cid(2)])
    })

    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'cá' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    await waitFor(() => expect(screen.queryByText('Đúng rồi')).not.toBeInTheDocument(), { timeout: 3000 })
    expect(await screen.findByText('fish')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'cá' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('pauses Recall timer during RecallHintDialog, handles timeout -> Next as wrong, and replays card', { timeout: 15_000 }, async () => {
    const database = await seedWorld({
      enabledGames: ['recall'],
      omitHints: ['game.recall_hint_seen'],
      cards: makeCards(2),
    })
    await savePreference(database, OWNER, 'game.recall.timer_seconds', 1)
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    const hint = await screen.findByRole('alertdialog', { name: 'Nhớ lại' })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200))
    })
    expect(screen.getByText('1 giây')).toBeInTheDocument()
    expect(screen.getByText('Hiện đáp án', { selector: 'button' })).toBeInTheDocument()
    expect(screen.queryByText('Tiếp', { selector: 'button' })).not.toBeInTheDocument()

    fireEvent.click(within(hint).getByRole('button', { name: 'Đã hiểu' }))
    await waitFor(async () => {
      const pref = await database.getOptional<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'game.recall_hint_seen'")
      expect(pref?.value).toBe('true')
    })

    expect(await screen.findByRole('button', { name: 'Tiếp' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('word-1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhớ được' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))

    expect(await screen.findByText('nghĩa-2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByText('nghĩa-1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('updates Recall timer via menu -> Cài đặt game while paused and resets active card timer', { timeout: 10_000 }, async () => {
    const database = await seedWorld({ enabledGames: ['recall'], cards: makeCards(1) })
    await savePreference(database, OWNER, 'game.recall.timer_seconds', 5)
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('5 giây', { selector: '[data-slot="badge"]' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const sheet = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cài đặt game' }))

    const settings = await screen.findByRole('dialog', { name: 'Cài đặt game' })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1100))
    })
    expect(screen.getByText('5 giây', { selector: '[data-slot="badge"]' })).toBeInTheDocument()

    const inc = within(settings).getByRole('button', { name: 'Tăng' })
    for (let i = 0; i < 7; i += 1) fireEvent.click(inc)
    expect(within(settings).getByText('12 giây')).toBeInTheDocument()
    fireEvent.click(within(settings).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cài đặt game' })).not.toBeInTheDocument())
    expect(await screen.findByText('12 giây', { selector: '[data-slot="badge"]' })).toBeInTheDocument()
    const pref = await database.getOptional<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'game.recall.timer_seconds'")
    expect(pref?.value).toBe('12')
  })

  it('updates Fill case sensitivity and separators via menu -> Cài đặt game and applies immediately', { timeout: 10_000 }, async () => {
    const database = await seedWorld({
      enabledGames: ['fill'],
      firstLang: 3,
      secondLang: 2,
      cards: [{ id: cid(1), first: 'Apple; Fruit', second: 'Quả táo', createdAt: STAMP }],
    })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('Quả táo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const sheet = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cài đặt game' }))

    const settings = await screen.findByRole('dialog', { name: 'Cài đặt game' })
    fireEvent.click(within(settings).getByRole('checkbox', { name: /Phân biệt chữ hoa, chữ thường/ }))
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Dấu chấm phẩy ( ; )' }))
    fireEvent.click(within(settings).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cài đặt game' })).not.toBeInTheDocument())

    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'apple' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('Chưa khớp với đáp án')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'Apple; Fruit' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    await waitFor(() => expect(screen.queryByText('Đúng rồi')).not.toBeInTheDocument(), { timeout: 3000 })
    expect(await screen.findByText('Quả táo')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: 'Apple; Fruit' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
  })
})

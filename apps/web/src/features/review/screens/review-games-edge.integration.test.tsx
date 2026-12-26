import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference, type PreferenceKey, type PreferenceValues } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { ReviewScreen } from './review-screen'

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))

const OWNER = 'owner-1'
const DECK = '00000000-0000-4000-8000-00000000d001'
const CARD_1 = '00000000-0000-4000-8000-00000000c001'
const CARD_2 = '00000000-0000-4000-8000-00000000c002'
const STAMP = '2026-01-01T00:00:00.000Z'
const DUE_STAMP = '2026-01-01T00:00:00.000Z'
const RECENT_STAMP = new Date().toISOString()

interface SeedOptions {
  boxId?: string
  lastAnsweredAt?: string
  lastGame?: string
  singleMode?: 'leitner' | 'simple' | 'blitz'
  skipCheckHint?: boolean
  cardBoxes?: readonly [string, string]
}

async function seedReviewDb(options: SeedOptions = {}) {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  for (const [index, code] of (['review', 'match', 'guess', 'recall', 'fill'] as const).entries()) {
    await database.execute('INSERT INTO study_games (id, code, sort_order, is_real_game) VALUES (?, ?, ?, ?)', [String(index + 1), code, index + 1, code === 'review' ? 0 : 1])
  }
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    const interval = position === 0 || position === 100 ? 0 : position * 86_400_000
    await database.execute(
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)",
      [`box-${index}`, OWNER, position, interval, index * 12, STAMP, STAMP],
    )
  }
  await database.execute('INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, 0, 10, ?, ?)', [OWNER, OWNER, STAMP, STAMP])
  await database.execute("INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, 'Món ăn', '', 0, ?, ?)", [DECK, OWNER, STAMP, STAMP])

  const prefs: Array<[PreferenceKey, PreferenceValues[PreferenceKey]]> = [
    ['game.speech_rate_hint_seen', true],
    ['game.recall_hint_seen', true],
    ['game.fill_right_hint_seen', true],
    ['game.forget_hint_seen', true],
    ...(options.skipCheckHint ? [] : [['game.check_hint_seen', true] as [PreferenceKey, boolean]]),
    ...(options.lastGame === undefined ? [] : [['review.last_game', options.lastGame as PreferenceValues['review.last_game']] as [PreferenceKey, PreferenceValues['review.last_game']]]),
    ...(options.singleMode === undefined ? [] : [['game.single.selection_mode', options.singleMode] as [PreferenceKey, PreferenceValues['game.single.selection_mode']]]),
  ]
  for (const [key, value] of prefs) {
    await savePreference(database, OWNER, key, value)
  }

  const boxes = options.cardBoxes ?? [options.boxId ?? 'box-1', options.boxId ?? 'box-1']
  const lastAnswered = options.lastAnsweredAt ?? DUE_STAMP
  const cards = [
    [CARD_1, '비빔밥', 'cơm trộn', boxes[0], '2026-01-01T00:00:01.000Z'],
    [CARD_2, '김치', 'kim chi', boxes[1], '2026-01-01T00:00:02.000Z'],
  ] as const
  for (const [id, first, second, boxId, createdAt] of cards) {
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, OWNER, DECK, createdAt, createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${id}-1`, OWNER, id, first, createdAt, createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${id}-2`, OWNER, id, second, createdAt, createdAt])
    await database.execute('INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, ?, 1, 1, 0, ?, ?, ?)', [id, OWNER, boxId, lastAnswered, createdAt, createdAt])
  }
  return database
}

async function completedGame(database: LiveSqliteTestDatabase) {
  await database.execute('INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)', ['cg-1', OWNER, CARD_1, STAMP, STAMP])
}

async function recallRight(word: string) {
  expect(await screen.findByText(word)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
  fireEvent.click(screen.getByRole('button', { name: /Nhớ được/ }))
}

describe('ReviewScreen game edges (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it('prioritizes due, learning, and new cards in a Leitner single game', async () => {
    const database = await seedReviewDb({ singleMode: 'leitner', cardBoxes: ['box-1', 'box-2'] })
    await database.execute('UPDATE card_progress SET last_answered_at = ? WHERE id = ?', [RECENT_STAMP, CARD_2])
    const third = '00000000-0000-4000-8000-00000000c003'
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [third, OWNER, DECK, STAMP, STAMP])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', '새것', ?, ?), (?, ?, ?, 'second', 'mới', ?, ?)", [`${third}-1`, OWNER, third, STAMP, STAMP, `${third}-2`, OWNER, third, STAMP, STAMP])
    await database.execute('INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, created_at, updated_at) VALUES (?, ?, ?, 0, 0, 0, ?, ?)', [third, OWNER, 'box-0', STAMP, STAMP])
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="single_game" game="recall" />)
    await recallRight('cơm trộn')
    await recallRight('kim chi')
    await recallRight('mới')
    await screen.findByRole('heading', { name: 'Xong vòng ôn, 3 thẻ' })
    await waitFor(async () => {
      expect(await database.getAll('SELECT id, box_id FROM card_progress ORDER BY id')).toEqual([{ id: CARD_1, box_id: 'box-2' }, { id: CARD_2, box_id: 'box-2' }, { id: third, box_id: 'box-1' }])
      expect(await database.getOptional('SELECT last_answered_at FROM card_progress WHERE id = ?', [CARD_2])).toEqual({ last_answered_at: RECENT_STAMP })
      expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'single_game'")).toHaveLength(3)
    })
  })

  it.each([
    ['move_to_previous_box', 'box-2', true, false],
    ['reset_to_new', 'box-0', false, true],
    ['nothing', 'box-3', true, true],
  ] as const)('applies %s after Recall is forgotten', async (action, box, keepsGame, hasMark) => {
    const database = await seedReviewDb({ boxId: 'box-3' })
    await database.execute('UPDATE srs_boxes SET wrong_answer_action = ?', [action])
    await completedGame(database)
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="recall" />)
    await screen.findByText('cơm trộn')
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    if (action === 'move_to_previous_box') expect(screen.getByRole('button', { name: /Đã quên.*Sang hộp 2/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Đã quên/ }))
    await waitFor(async () => {
      const progress = await database.getOptional<{ box_id: string; last_answered_at: string }>('SELECT box_id, last_answered_at FROM card_progress WHERE id = ?', [CARD_1])
      expect(progress?.box_id).toBe(box)
      if (action === 'nothing') expect(progress?.last_answered_at).not.toBe(DUE_STAMP)
      expect(await database.getAll('SELECT id FROM card_completed_games WHERE card_id = ?', [CARD_1])).toHaveLength(keepsGame ? 1 : 0)
      expect(await database.getAll("SELECT id FROM card_check_marks WHERE card_id = ? AND source = 'repeat'", [CARD_1])).toHaveLength(hasMark ? 1 : 0)
    })
  })

  it.each(['guess', 'recall', 'fill'] as const)('forgets a card without recording an answer in %s', async (game) => {
    const database = await seedReviewDb()
    await database.execute("DELETE FROM user_preferences WHERE key = 'game.forget_hint_seen'")
    await completedGame(database)
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game={game} />)
    if (game === 'recall') fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
    if (game === 'fill') fireEvent.click(await screen.findByRole('button', { name: 'Trợ giúp' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tôi quên từ này' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Quên hẳn từ này?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quên từ này' }))
    await waitFor(async () => {
      expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_1])).toEqual({ box_id: 'box-0' })
      expect(await database.getAll('SELECT id FROM card_completed_games WHERE card_id = ?', [CARD_1])).toEqual([])
      expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
      expect(await database.getOptional("SELECT value FROM user_preferences WHERE key = 'game.forget_hint_seen'")).toEqual({ value: 'true' })
    })
  })

  it('demotes a Fill card after showing the answer and keeps it for retry without stats', async () => {
    const database = await seedReviewDb({ boxId: 'box-3' })
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="fill" />)
    await screen.findByText('cơm trộn')
    fireEvent.click(screen.getByRole('button', { name: 'Trợ giúp' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(screen.getByLabelText('Câu trả lời của bạn')).toBeInTheDocument()
    await waitFor(async () => {
      expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_1])).toEqual({ box_id: 'box-1' })
      expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
    })
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    await screen.findByText('kim chi')
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '김치' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
  })

  it('reveals the answer on timeout and records a wrong answer on Tiếp', async () => {
    const database = await seedReviewDb({ boxId: 'box-3' })
    await savePreference(database, OWNER, 'game.recall.timer_seconds', 1)
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="recall" />)
    await screen.findByText('cơm trộn')
    expect(await screen.findByRole('button', { name: 'Tiếp' }, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nhớ được|Đã quên/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    await waitFor(async () => expect(await database.getOptional('SELECT box_id FROM card_progress WHERE id = ?', [CARD_1])).toEqual({ box_id: 'box-1' }))
  })
  it('reviews only visible matching roots in descending box order', async () => {
    const database = await seedReviewDb({ cardBoxes: ['box-1', 'box-3'] })
    await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('3', 'en', 'English', 'ltr')")
    await database.execute("INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, is_hidden, created_at, updated_at) VALUES ('second', ?, 1, 2, 'Second', 0, ?, ?), ('hidden', ?, 1, 2, 'Hidden', 1, ?, ?), ('other', ?, 3, 2, 'Other', 0, ?, ?), ('reverse', ?, 2, 1, 'Reverse', 0, ?, ?)", [OWNER, STAMP, STAMP, OWNER, STAMP, STAMP, OWNER, STAMP, STAMP, OWNER, STAMP, STAMP])
    await database.execute("UPDATE cards SET deck_id = 'second' WHERE id = ?", [CARD_2])
    for (const deck of ['hidden', 'other', 'reverse']) {
      await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [deck, OWNER, deck, STAMP, STAMP])
      await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?), (?, ?, ?, 'second', ?, ?, ?)", [`${deck}-1`, OWNER, deck, deck, STAMP, STAMP, `${deck}-2`, OWNER, deck, deck, STAMP, STAMP])
      await database.execute('INSERT INTO card_progress (id, owner_id, box_id, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?, ?)', [deck, OWNER, 'box-3', STAMP, STAMP, STAMP])
    }
    await savePreference(database, OWNER, 'srs.repeat_order', 'descending')
    local.current = database
    await renderWithRouter(<ReviewScreen scope={{ firstLanguageId: 1, secondLanguageId: 2 }} mode="repeat" game="recall" />)
    await recallRight('kim chi')
    await recallRight('cơm trộn')
    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
  })

  it('pauses Recall while game settings are open and applies the new timer', async () => {
    const database = await seedReviewDb()
    await savePreference(database, OWNER, 'game.recall.timer_seconds', 2)
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="recall" />)
    await screen.findByText('cơm trộn')
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const menu = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    fireEvent.click(within(menu).getByRole('button', { name: 'Cài đặt game' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cài đặt game' })
    await new Promise((resolve) => setTimeout(resolve, 2200))
    expect(screen.queryByRole('button', { name: 'Tiếp' })).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tăng' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(await screen.findByText('3 giây', { selector: '[data-slot="badge"]' })).toBeInTheDocument()
    await waitFor(async () => expect(await database.getOptional("SELECT value FROM user_preferences WHERE key = 'game.recall.timer_seconds'")).toEqual({ value: '3' }))
  })
})




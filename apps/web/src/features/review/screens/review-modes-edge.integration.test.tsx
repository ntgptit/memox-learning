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

describe('ReviewScreen Match edge cases (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it.each([
    ['repeat_intermediate', 'box-2', RECENT_STAMP],
    ['check', 'box-8', DUE_STAMP],
  ] as const)('keeps progress after a wrong match in %s', { timeout: 10000 }, async (mode, box, lastAnsweredAt) => {
    const database = await seedReviewDb({ boxId: box, lastAnsweredAt })
    await database.execute('INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)', ['cg-1', OWNER, CARD_1, STAMP, STAMP])
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode={mode} game="match" />)
    await screen.findByRole('heading', { name: 'Ghép từ với nghĩa' })
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'kim chi' })).not.toHaveAttribute('data-feedback', 'wrong'), { timeout: 2000 })
    expect(await database.getOptional('SELECT box_id, attempt_count FROM card_progress WHERE id = ?', [CARD_1])).toEqual({ box_id: box, attempt_count: 1 })
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'cơm trộn' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '비빔밥' })).not.toBeInTheDocument(), { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: '김치' }))
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))
    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' }, { timeout: 3000 })).toBeInTheDocument()
    expect(within(screen.getByRole('heading', { name: 'Cần chú ý' }).closest('section')!).getByText('비빔밥')).toBeInTheDocument()
    await waitFor(async () => {
      expect(await database.getOptional('SELECT box_id, attempt_count FROM card_progress WHERE id = ?', [CARD_1])).toEqual({ box_id: box, attempt_count: 2 })
      expect(await database.getAll('SELECT id FROM card_completed_games WHERE card_id = ?', [CARD_1])).toEqual([{ id: 'cg-1' }])
      expect(await database.getAll('SELECT card_id FROM card_check_marks WHERE source = ? ORDER BY card_id', [mode])).toEqual([{ card_id: CARD_1 }, { card_id: CARD_2 }])
      expect(await database.getAll('SELECT wrong_repeat_count, right_repeat_count FROM study_day_pair_stats')).toEqual([{ wrong_repeat_count: 1, right_repeat_count: 2 }])
    })
  })
})


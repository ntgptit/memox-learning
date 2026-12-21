import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'
import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithIntl } from '../../../../tests/render'
import { LearningScreen } from './learning-screen'
import { ReviewScreen } from './review-screen'
import { PracticeScreen } from './practice-screen'
import { useSettingsData } from './use-settings-data'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (original) => ({
  ...(await original<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: OWNER } } } }),
}))

function Review() {
  const data = useSettingsData()
  return <ReviewScreen data={data} />
}

function Practice() {
  const data = useSettingsData()
  return <PracticeScreen data={data} />
}

function Screen() {
  const data = useSettingsData()
  return <LearningScreen data={data} />
}

beforeEach(async () => {
  clearReadCache()
  const db = new LiveSqliteTestDatabase(localSchemaSql())
  await db.execute('INSERT INTO study_settings (id, owner_id, window_size, shuffle_cards) VALUES (?, ?, 5, 1)', [OWNER, OWNER])
  await db.execute("INSERT INTO study_games (id, code, sort_order) VALUES ('1', 'review', 1), ('2', 'match', 2), ('3', 'guess', 3), ('4', 'recall', 4), ('5', 'fill', 5)")
  for (let i = 1; i <= 5; i++) await db.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled) VALUES (?, ?, ?, 1)', [`setting-${i}`, OWNER, i])
  local.current = db
})

afterEach(() => { local.current = null })

it('reflects learning settings and preserves the last enabled game', async () => {
  const db = local.current!
  const user = userEvent.setup()
  renderWithIntl(<Screen />)
  const shuffle = await screen.findByRole('switch', { name: 'Xáo trộn thẻ' })
  await user.click(screen.getByRole('combobox', { name: 'Số thẻ mỗi lượt học' }))
  await user.click(await screen.findByRole('option', { name: '10 thẻ' }))
  await waitFor(async () => expect((await db.getOptional<{ window_size: number }>('SELECT window_size FROM study_settings'))?.window_size).toBe(10))
  expect(screen.getByRole('combobox', { name: 'Số thẻ mỗi lượt học' })).toHaveTextContent('10 thẻ')
  await user.click(shuffle)
  await waitFor(async () => expect((await db.getOptional<{ shuffle_cards: number }>('SELECT shuffle_cards FROM study_settings'))?.shuffle_cards).toBe(0))
  expect(shuffle).not.toBeChecked()
  for (const name of ['Xem lại', 'Ghép đôi', 'Đoán', 'Nhớ lại']) {
    await user.click(screen.getByRole('switch', { name }))
    await waitFor(() => expect(screen.getByRole('switch', { name })).not.toBeChecked())
  }
  expect(screen.getByRole('switch', { name: 'Điền' })).toHaveAttribute('data-disabled')
  const rows = await db.getAll<{ is_enabled: number }>('SELECT is_enabled FROM study_game_settings ORDER BY game_id')
  expect(rows.map((row) => row.is_enabled)).toEqual([0, 0, 0, 0, 1])
})



async function choose(label: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
  await waitFor(() => expect(screen.getByRole('combobox', { name: label })).toHaveTextContent(option))
}

async function preference(key: string, value: unknown) {
  await waitFor(async () => {
    const row = await local.current!.getOptional<{ value: string }>('SELECT value FROM user_preferences WHERE key = ?', [key])
    expect(row).not.toBeNull()
    expect(JSON.parse(row!.value)).toEqual(value)
  })
}

it('reflects review preferences, wrong answers and intervals', async () => {
  const db = local.current!
  for (const [position, days] of [[0, 0], [1, 1], [2, 2], [3, 3], [4, 7], [5, 14], [6, 30], [7, 90], [100, 0]] as const) {
    await db.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, 0, 'move_to_first_box', '2026-01-01')", [`box-${position}`, position, days * 86_400_000])
  }
  renderWithIntl(<Review />)
  expect(await screen.findByText('7 hộp · từ 1 đến 90 ngày')).toBeInTheDocument()
  await choose('Thứ tự ôn', 'Hộp cao trước')
  await preference('srs.repeat_order', 'descending')
  for (const [label, value] of [['Lùi 1 hộp', 'move_to_previous_box'], ['Về thẻ mới', 'reset_to_new']] as const) {
    await choose('Khi trả lời sai', label)
    await waitFor(async () => {
      const rows = await db.getAll<{ wrong_answer_action: string }>('SELECT wrong_answer_action FROM srs_boxes')
      expect(rows.map((row) => row.wrong_answer_action)).toEqual(Array(9).fill(value))
    })
  }
  await userEvent.click(screen.getByRole('button', { name: /Khoảng ôn/ }))
  const box = await screen.findByRole('textbox', { name: 'Hộp 7' })
  await userEvent.clear(box)
  await userEvent.type(box, '120')
  await userEvent.click(screen.getByRole('button', { name: 'Xong' }))
  await waitFor(async () => expect((await db.getOptional<{ review_interval_ms: number }>('SELECT review_interval_ms FROM srs_boxes WHERE position = 7'))?.review_interval_ms).toBe(120 * 86_400_000))
  expect(await screen.findByText('7 hộp · từ 1 đến 120 ngày')).toBeInTheDocument()
})

it('reflects practice preferences and language defaults', async () => {
  const db = local.current!
  await db.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'de', 'German', 'ltr'), ('2', 'ko', 'Korean', 'ltr')")
  await db.execute("INSERT INTO decks (id, owner_id, first_language_id, second_language_id) VALUES ('deck', ?, 1, 2)", [OWNER])
  renderWithIntl(<Practice />)
  await screen.findByRole('switch', { name: 'Tiếng Đức' })
  for (const [label, value] of [['Đơn giản', 'simple'], ['Blitz', 'blitz']] as const) {
    await choose('Cách chọn thẻ', label)
    await preference('game.single.selection_mode', value)
  }
  await choose('Đếm ngược', '15 giây')
  await preference('game.recall.timer_seconds', 15)
  await userEvent.click(screen.getByRole('button', { name: 'Dấu phẩy ( , )' }))
  await preference('game.fill.separators', [';'])
  expect(screen.getByRole('button', { name: 'Dấu phẩy ( , )' })).toHaveAttribute('aria-pressed', 'false')
  const german = screen.getByRole('switch', { name: 'Tiếng Đức' })
  const korean = screen.getByRole('switch', { name: 'Tiếng Hàn' })
  expect(german).toBeChecked()
  expect(korean).not.toBeChecked()
  await userEvent.click(korean)
  await preference('game.fill.case_sensitive', { ko: true })
  await waitFor(() => expect(korean).toBeChecked())
  await userEvent.click(german)
  await preference('game.fill.case_sensitive', { ko: true, de: false })
  await waitFor(() => expect(german).not.toBeChecked())
})

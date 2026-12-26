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

describe('ReviewScreen integration (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it('plays Ôn tập from game picker with Recall, replays forgotten cards, updates DB/stats, and starts a new round', { timeout: 10_000 }, async () => {
    const database = await seedReviewDb({ lastGame: 'guess' })
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game={null} />)

    expect(await screen.findByRole('heading', { name: 'Ôn 2 thẻ bằng cách nào?' })).toBeInTheDocument()
    const guessChoice = screen.getByRole('button', { name: /^Đoán/ })
    expect(within(guessChoice).getByText('Lần trước')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Nhớ lại/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu với Nhớ lại' }))

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: /Nhớ được.*Sang hộp 2/ }))

    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: /Đã quên.*Sang hộp 1/ }))

    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: /Nhớ được.*Sang hộp 2/ }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    const attention = screen.getByRole('heading', { name: 'Cần chú ý' }).closest('section')!
    expect(within(attention).getByText('1 thẻ')).toBeInTheDocument()
    expect(within(attention).getByText('김치')).toBeInTheDocument()
    expect(within(attention).queryByText('비빔밥')).not.toBeInTheDocument()
    expect(screen.queryByText('Không sai thẻ nào')).not.toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Các ngày của tuần này' })).toBeInTheDocument()

    await waitFor(async () => {
      const progress = await database.getAll<{ id: string; box_id: string; attempt_count: number; success_count: number }>('SELECT id, box_id, attempt_count, success_count FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-2', attempt_count: 2, success_count: 2 },
        { id: CARD_2, box_id: 'box-1', attempt_count: 2, success_count: 1 },
      ])
      const marks = await database.getAll<{ card_id: string; source: string }>('SELECT card_id, source FROM card_check_marks')
      expect(marks).toEqual([{ card_id: CARD_1, source: 'repeat' }])
      const stats = await database.getAll<{ right_repeat_count: number; wrong_repeat_count: number }>('SELECT right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')
      expect(stats).toEqual([{ right_repeat_count: 2, wrong_repeat_count: 1 }])
      const pref = await database.getOptional<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'review.last_game'")
      expect(pref?.value).toBe('"recall"')
    })

    await database.execute('UPDATE card_progress SET last_answered_at = ?', [DUE_STAMP])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu vòng mới' }))

    expect(await screen.findByRole('heading', { name: 'Ôn 2 thẻ bằng cách nào?' })).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /^Nhớ lại/ })).getByText('Lần trước')).toBeInTheDocument()
    expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'repeat'")).toEqual([])
  })

  it('plays Match (correct & wrong pairs) in Ôn tập', { timeout: 10_000 }, async () => {
    const database = await seedReviewDb()
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="match" />)

    expect(await screen.findByRole('heading', { name: 'Ghép từ với nghĩa' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'kim chi' })).not.toHaveAttribute('data-feedback', 'wrong'), { timeout: 2000 })

    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'cơm trộn' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '비빔밥' })).not.toBeInTheDocument(), { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: '김치' }))
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' }, { timeout: 3000 })).toBeInTheDocument()
    const attention = screen.getByRole('heading', { name: 'Cần chú ý' }).closest('section')!
    expect(within(attention).getByText('비빔밥')).toBeInTheDocument()
    await waitFor(async () => {
      const boxes = await database.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(boxes).toEqual([
        { id: CARD_1, box_id: 'box-2' },
        { id: CARD_2, box_id: 'box-2' },
      ])
      const stats = await database.getAll<{ right_repeat_count: number; wrong_repeat_count: number }>('SELECT right_repeat_count, wrong_repeat_count FROM study_day_pair_stats')
      expect(stats).toEqual([{ right_repeat_count: 2, wrong_repeat_count: 1 }])
    })
  })

  it.each([false, true])('Guess: "Tôi quên từ này" while the right pick is held forgets the card on screen and moves on at once (dialog first: %s)', { timeout: 10_000 }, async (dialogFirst) => {
    const database = await seedReviewDb()
    if (dialogFirst) await savePreference(database, OWNER, 'game.forget_hint_seen', false)
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="guess" />)
    expect(await screen.findByRole('list', { name: 'Các đáp án' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /cơm trộn/ }))
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tôi quên từ này' }))
    if (dialogFirst) fireEvent.click(await screen.findByRole('button', { name: 'Quên từ này' }))
    expect(screen.getByText('김치')).toBeInTheDocument()
    expect(screen.queryByText('비빔밥')).not.toBeInTheDocument()
    await waitFor(async () =>
      expect(await database.getAll('SELECT id, box_id, attempt_count FROM card_progress ORDER BY id')).toEqual([
        { id: CARD_1, box_id: 'box-0', attempt_count: 3 },
        { id: CARD_2, box_id: 'box-1', attempt_count: 1 },
      ]),
    )
  })

  it('plays Guess and Fill in Ôn tập', { timeout: 15_000 }, async () => {
    const guessDb = await seedReviewDb()
    local.current = guessDb
    const guessView = await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="guess" />)
    expect(await screen.findByRole('list', { name: 'Các đáp án' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /cơm trộn/ }))
    expect(await screen.findByText('김치', {}, { timeout: 3000 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /kim chi/ }))
    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' }, { timeout: 3000 })).toBeInTheDocument()
    guessView.unmount()

    clearReadCache()
    const fillDb = await seedReviewDb()
    local.current = fillDb
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="fill" />)
    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByText('kim chi', {}, { timeout: 3000 })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '김치' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('says a clean round was one and shows the week only for the first round of the day', { timeout: 15_000 }, async () => {
    const database = await seedReviewDb()
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="recall" />)
    const rememberBoth = async () => {
      for (const meaning of ['cơm trộn', 'kim chi']) {
        expect(await screen.findByText(meaning)).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
        fireEvent.click(screen.getByRole('button', { name: /Nhớ được/ }))
      }
      expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    }
    await rememberBoth()
    expect(screen.getByText('Không sai thẻ nào')).toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Các ngày của tuần này' })).toBeInTheDocument()

    await database.execute('UPDATE card_progress SET last_answered_at = ?', [DUE_STAMP])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu vòng mới' }))
    await rememberBoth()
    expect(screen.getByText('Không sai thẻ nào')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Các ngày của tuần này' })).not.toBeInTheDocument()
  })

  it('a card forgotten after its right pick keeps the round from being called clean', { timeout: 10_000 }, async () => {
    local.current = await seedReviewDb()
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat" game="guess" />)
    expect(await screen.findByRole('list', { name: 'Các đáp án' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /cơm trộn/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Tôi quên từ này' }))
    expect(await screen.findByText('김치')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /kim chi/ }))
    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByText('Không sai thẻ nào')).not.toBeInTheDocument()
  })

  it('plays Ôn sớm (repeat_intermediate): keeps box-2 and last_answered_at on right, moves wrong to box-1', async () => {
    const database = await seedReviewDb({ boxId: 'box-2', lastAnsweredAt: RECENT_STAMP })
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="repeat_intermediate" game="recall" />)

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đã quên' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    await waitFor(async () => {
      const progress = await database.getAll<{ id: string; box_id: string; last_answered_at: string }>('SELECT id, box_id, last_answered_at FROM card_progress ORDER BY id')
      expect(progress[0]).toEqual({ id: CARD_1, box_id: 'box-2', last_answered_at: RECENT_STAMP })
      expect(progress[1]?.box_id).toBe('box-1')
      const marks = await database.getAll<{ card_id: string; source: string }>('SELECT card_id, source FROM card_check_marks')
      expect(marks).toEqual([{ card_id: CARD_1, source: 'repeat_intermediate' }])
    })
  })

  it('plays Kiểm tra (check): shows CheckHintDialog on first run, keeps box-8 on right and moves wrong to box-1', async () => {
    const database = await seedReviewDb({ boxId: 'box-8', skipCheckHint: true })
    local.current = database
    await renderWithRouter(<ReviewScreen scope={DECK} mode="check" game="recall" />)

    const dialog = await screen.findByRole('alertdialog', { name: 'Kiểm tra thẻ đã thuộc' })
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Không hiện lại' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Bắt đầu' }))

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đã quên' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    await waitFor(async () => {
      const progress = await database.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-8' },
        { id: CARD_2, box_id: 'box-1' },
      ])
      const marks = await database.getAll<{ card_id: string; source: string }>('SELECT card_id, source FROM card_check_marks')
      expect(marks).toEqual([{ card_id: CARD_1, source: 'check' }])
      const pref = await database.getOptional<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'game.check_hint_seen'")
      expect(pref?.value).toBe('true')
    })
  })

  it('plays Một game (single_game) in simple and blitz selection modes', async () => {
    const simpleDb = await seedReviewDb({ singleMode: 'simple', cardBoxes: ['box-1', 'box-2'] })
    await simpleDb.execute('INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?), (?, ?, ?, 1, ?, ?)', ['cg-1', OWNER, CARD_1, STAMP, STAMP, 'cg-2', OWNER, CARD_2, STAMP, STAMP])
    local.current = simpleDb
    const simpleView = await renderWithRouter(<ReviewScreen scope={DECK} mode="single_game" game="recall" />)

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đã quên' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    await waitFor(async () => {
      const progress = await simpleDb.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-8' },
        { id: CARD_2, box_id: 'box-0' },
      ])
      expect(await simpleDb.getAll('SELECT card_id FROM card_completed_games ORDER BY card_id')).toEqual([{ card_id: CARD_1 }])
    })
    simpleView.unmount()

    clearReadCache()
    const blitzDb = await seedReviewDb({ singleMode: 'blitz', cardBoxes: ['box-1', 'box-2'] })
    await blitzDb.execute("INSERT INTO card_check_marks (id, owner_id, card_id, source, created_at, updated_at) VALUES ('cm-1', ?, ?, 'single_game', ?, ?)", [OWNER, CARD_1, STAMP, STAMP])
    await blitzDb.execute('INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?), (?, ?, ?, 1, ?, ?)', ['cg-1', OWNER, CARD_1, STAMP, STAMP, 'cg-2', OWNER, CARD_2, STAMP, STAMP])
    local.current = blitzDb
    await renderWithRouter(<ReviewScreen scope={DECK} mode="single_game" game="recall" />)

    expect(await screen.findByText('cơm trộn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
    expect(await screen.findByText('kim chi')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đã quên' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hiện đáp án' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))

    expect(await screen.findByRole('heading', { name: 'Xong vòng ôn, 2 thẻ' })).toBeInTheDocument()
    await waitFor(async () => {
      const progress = await blitzDb.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
      expect(progress).toEqual([
        { id: CARD_1, box_id: 'box-8' },
        { id: CARD_2, box_id: 'box-2' },
      ])
      expect(await blitzDb.getAll('SELECT card_id FROM card_completed_games ORDER BY card_id')).toEqual([{ card_id: CARD_1 }])
    })
  })
})

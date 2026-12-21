import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference, type PreferenceKey } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { LearnScreen } from './learn-screen'

class WatchableLiveDatabase extends LiveSqliteTestDatabase {
  async *watch(sql: string, parameters: unknown[] = [], options: { signal?: AbortSignal } = {}) {
    for (;;) {
      yield { rows: { _array: await this.getAll(sql, parameters) } }
      if (options.signal?.aborted) return
      await new Promise<void>((resolve) => {
        const stop = this.onChangeWithCallback(
          {
            onChange: () => {
              stop()
              resolve()
            },
          },
          { signal: options.signal },
        )
        options.signal?.addEventListener(
          'abort',
          () => {
            stop()
            resolve()
          },
          { once: true },
        )
      })
      if (options.signal?.aborted) return
    }
  }
}

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))
vi.mock('../hooks/use-wake-lock', () => ({ useWakeLock: () => undefined }))

const OWNER = 'owner-1'
const DECK_A = '00000000-0000-4000-8000-00000000d001'
const MISSING_DECK = '00000000-0000-4000-8000-00000000dead'
const STAMP = '2026-01-01T00:00:00.000Z'
const ALL_GAMES = ['review', 'match', 'guess', 'recall', 'fill'] as const

const cid = (n: number) => `00000000-0000-4000-8000-00000000c00${n}`

interface SeedCard {
  id: string
  first: string
  second: string
  createdAt: string
  boxId?: string
  lastAnsweredAt?: string
}

async function seedWorld(options: {
  enabledGames: readonly string[]
  windowSize?: number
  shuffle?: boolean
  watchable?: boolean
  cards: readonly SeedCard[]
}) {
  const database = options.watchable ? new WatchableLiveDatabase(localSchemaSql()) : new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  for (const [index, code] of ALL_GAMES.entries()) {
    const id = index + 1
    await database.execute('INSERT INTO study_games (id, code, sort_order, is_real_game) VALUES (?, ?, ?, ?)', [String(id), code, id, code === 'review' ? 0 : 1])
    await database.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
      `gs-${id}`, OWNER, id, options.enabledGames.includes(code) ? 1 : 0, STAMP, STAMP,
    ])
  }
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    const interval = position === 1 ? 86_400_000 : position === 0 || position === 100 ? 0 : position * 86_400_000
    await database.execute(
      "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)",
      [`box-${index}`, OWNER, position, interval, index * 12, STAMP, STAMP],
    )
  }
  await database.execute('INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
    OWNER, OWNER, options.shuffle ? 1 : 0, options.windowSize ?? 10, STAMP, STAMP,
  ])
  const hints: PreferenceKey[] = ['game.review.swipe_hint_seen', 'game.speech_rate_hint_seen', 'game.recall_hint_seen', 'game.fill_right_hint_seen', 'game.forget_hint_seen']
  for (const key of hints) await savePreference(database, OWNER, key, true)
  await database.execute('INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, ?, 0, ?, ?)', [
    DECK_A, OWNER, 'Bộ đồng bộ', '', STAMP, STAMP,
  ])
  for (const card of options.cards) {
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [card.id, OWNER, DECK_A, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${card.id}-1`, OWNER, card.id, card.first, card.createdAt, card.createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${card.id}-2`, OWNER, card.id, card.second, card.createdAt, card.createdAt])
    await database.execute('INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?)', [
      card.id, OWNER, card.boxId ?? 'box-0', card.lastAnsweredAt ?? STAMP, card.createdAt, card.createdAt,
    ])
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

describe('LearnScreen settings, completion branches, states & multi-device watch', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
  })

  it('respects window_size=5, shuffle=0, and enabledGames=[review, recall], then continues into next 2 cards', { timeout: 15_000 }, async () => {
    const database = await seedWorld({ enabledGames: ['review', 'recall'], windowSize: 5, shuffle: false, cards: makeCards(7) })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    for (let i = 1; i <= 5; i += 1) {
      expect(await screen.findByText(`word-${i}`)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    }

    expect(await screen.findByRole('button', { name: 'Hiện đáp án' })).toBeInTheDocument()
    for (let i = 1; i <= 5; i += 1) {
      expect(await screen.findByText(`nghĩa-${i}`)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
      fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
    }

    const continueBtn = await screen.findByRole('button', { name: 'Học tiếp · 2 thẻ mới' }, { timeout: 3000 })
    expect(screen.getByRole('link', { name: 'Xong' })).toBeInTheDocument()

    const boxes = await database.getAll<{ id: string; box_id: string }>('SELECT id, box_id FROM card_progress ORDER BY id')
    expect(boxes.slice(0, 5).every((r) => r.box_id === 'box-1')).toBe(true)
    expect(boxes.slice(5).every((r) => r.box_id === 'box-0')).toBe(true)

    fireEvent.click(continueBtn)
    expect(await screen.findByText('Thẻ mới 1 trên 2')).toBeInTheDocument()
    expect(screen.getByText('word-6')).toBeInTheDocument()
  })

  it('shows "Ôn tập · 1" + "Xong" when all new cards learned and 1 card is due, and only "Xong" when 0 due', { timeout: 10_000 }, async () => {
    const dueDb = await seedWorld({
      enabledGames: ['review'],
      cards: [
        { id: cid(1), first: 'new-1', second: 'mới', createdAt: '2026-01-01T00:00:01.000Z' },
        { id: cid(2), first: 'due-1', second: 'đến hạn', createdAt: '2026-01-01T00:00:02.000Z', boxId: 'box-1', lastAnsweredAt: '2020-01-01T00:00:00.000Z' },
      ],
    })
    local.current = dueDb
    const first = await renderWithRouter(<LearnScreen scope={DECK_A} />)
    expect(await screen.findByText('new-1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Ôn tập · 1' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xong' })).toBeInTheDocument()
    first.unmount()

    clearReadCache()
    const cleanDb = await seedWorld({
      enabledGames: ['review'],
      cards: [{ id: cid(1), first: 'new-only', second: 'mới', createdAt: STAMP }],
    })
    local.current = cleanDb
    await renderWithRouter(<LearnScreen scope={DECK_A} />)
    expect(await screen.findByText('new-only')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText('Đã học hết thẻ mới', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xong' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ôn tập/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Học tiếp/ })).not.toBeInTheDocument()
  })

  it('renders missing deck, nothing to learn (ST-C-LEARN-EMPTY), and saveFailed alert on DB write error', async () => {
    const missingDb = await seedWorld({ enabledGames: ['review'], cards: [] })
    local.current = missingDb
    const first = await renderWithRouter(<LearnScreen scope={MISSING_DECK} />)
    expect(await screen.findByText(/Không tìm thấy bộ thẻ này/)).toBeInTheDocument()
    first.unmount()

    clearReadCache()
    const emptyDb = await seedWorld({
      enabledGames: ['review'],
      cards: [{ id: cid(1), first: 'done', second: 'đã học', createdAt: STAMP, boxId: 'box-1' }],
    })
    local.current = emptyDb
    const second = await renderWithRouter(<LearnScreen scope={DECK_A} />)
    expect(await screen.findByText('Không còn thẻ mới để học')).toBeInTheDocument()
    second.unmount()

    clearReadCache()
    const failDb = await seedWorld({ enabledGames: ['review', 'fill'], cards: makeCards(2) })
    local.current = failDb
    await renderWithRouter(<LearnScreen scope={DECK_A} />)
    expect(await screen.findByText('word-1')).toBeInTheDocument()
    vi.spyOn(failDb, 'writeTransaction').mockRejectedValueOnce(new Error('disk full'))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(await screen.findByText(/Chưa lưu được tiến độ trên máy này/)).toBeInTheDocument()
  })

  it('shows SessionElsewhereDialog on foreign revision update and on remote session completion via LiveSqlite watch', { timeout: 10_000 }, async () => {
    const database = await seedWorld({ enabledGames: ['review', 'recall'], watchable: true, cards: makeCards(2) })
    local.current = database
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('word-1')).toBeInTheDocument()
    const row = await database.getOptional<{ id: string; state: string }>('SELECT id, state FROM study_sessions')
    const remoteState = { ...JSON.parse(row!.state), position: 1, results: { review: { [cid(1)]: 'correct' } } }
    await database.execute('UPDATE study_sessions SET revision = revision + 1, state = ? WHERE id = ?', [JSON.stringify(remoteState), row!.id])

    const foreignDialog = await screen.findByRole('alertdialog', { name: 'Phiên học này vừa được học tiếp trên thiết bị khác' })
    expect(within(foreignDialog).getByRole('button', { name: 'Tiếp tục ở đây' })).toBeInTheDocument()
    fireEvent.click(within(foreignDialog).getByRole('button', { name: 'Dùng tiến độ mới' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(await screen.findByText('word-2')).toBeInTheDocument()

    await database.execute("UPDATE study_sessions SET status = 'completed', revision = revision + 1 WHERE id = ?", [row!.id])
    const finishedDialog = await screen.findByRole('alertdialog', { name: 'Phiên học này đã kết thúc trên thiết bị khác' })
    expect(within(finishedDialog).getByRole('button', { name: 'Thoát' })).toBeInTheDocument()
    expect(within(finishedDialog).getByRole('button', { name: 'Học tiếp thẻ mới' })).toBeInTheDocument()
  })
})

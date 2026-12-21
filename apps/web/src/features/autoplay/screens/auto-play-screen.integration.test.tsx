import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import type { SpeechJob } from '@/shared/lib/speech'

import { localSchemaSql } from '../../../../tests/local-schema'
import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { renderWithRouter } from '../../../../tests/router'
import { AutoPlayScreen } from './auto-play-screen'

interface PendingSpeech {
  text: string
  lang: string
  cancelled: boolean
  resolve: (result: 'done' | 'error') => void
}

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))
const speechQueue = vi.hoisted(() => ({ items: [] as PendingSpeech[] }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))
vi.mock('@/shared/lib/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/speech')>()),
  speak: (text: string, lang: string): SpeechJob => {
    let settleOutcome: (result: 'done' | 'error') => void = () => undefined
    let settleFinished: () => void = () => undefined
    const outcome = new Promise<'done' | 'error'>((resolve) => {
      settleOutcome = resolve
    })
    const finished = new Promise<void>((resolve) => {
      settleFinished = resolve
    })
    const item: PendingSpeech = {
      text,
      lang,
      cancelled: false,
      resolve: (result) => {
        settleOutcome(result)
        settleFinished()
      },
    }
    speechQueue.items.push(item)
    return {
      outcome,
      finished,
      cancel: () => {
        item.cancelled = true
        item.resolve('done')
      },
    }
  },
}))

const OWNER = 'owner-1'
const DECK = '00000000-0000-4000-8000-00000000d001'
const CARD_1 = '00000000-0000-4000-8000-00000000c001'
const CARD_2 = '00000000-0000-4000-8000-00000000c002'
const STAMP = '2026-01-01T00:00:00.000Z'

async function seedDatabase(repeat = false): Promise<LiveSqliteTestDatabase> {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  await database.execute(
    "INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES ('box-1', ?, 1, 86400000, 12, 'move_to_first_box', ?, ?)",
    [OWNER, STAMP, STAMP],
  )
  await database.execute(
    "INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, 'Món ăn', '', 0, ?, ?)",
    [DECK, OWNER, STAMP, STAMP],
  )
  await database.execute(
    'INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, 0, 10, ?, ?)',
    [OWNER, OWNER, STAMP, STAMP],
  )
  await savePreference(database, OWNER, 'game.autoplay.pause_ms', 0)
  await savePreference(database, OWNER, 'game.autoplay.pause_between_cards_ms', 0)
  await savePreference(database, OWNER, 'game.autoplay.repeat', repeat)
  const cards = [
    [CARD_1, '비빔밥', 'cơm trộn', '2026-01-01T00:00:01.000Z'],
    [CARD_2, '김치', 'kim chi', '2026-01-01T00:00:02.000Z'],
  ] as const
  for (const [id, first, second, createdAt] of cards) {
    await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, OWNER, DECK, createdAt, createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${id}-1`, OWNER, id, first, createdAt, createdAt])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${id}-2`, OWNER, id, second, createdAt, createdAt])
    await database.execute(
      'INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, ?, 1, 1, 0, ?, ?, ?)',
      [id, OWNER, 'box-1', STAMP, createdAt, createdAt],
    )
  }
  return database
}

describe('AutoPlayScreen integration (live SQLite -> UI)', () => {
  let database: LiveSqliteTestDatabase

  beforeEach(async () => {
    clearReadCache()
    localStorage.clear()
    speechQueue.items = []
    database = await seedDatabase(false)
    local.current = database
  })

  it('shows both card faces, toggles pause/resume, writes auto_play marks and leaves SRS progress and day stats untouched', async () => {
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    expect(screen.getByText('cơm trộn')).toBeInTheDocument()
    expect(screen.getByText('Thẻ 1 trên 2')).toBeInTheDocument()

    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    const marks = await database.getAll<{ card_id: string; source: string }>('SELECT card_id, source FROM card_check_marks')
    expect(marks).toEqual([{ card_id: CARD_1, source: 'auto_play' }])

    const progressBefore = await database.getAll<{ id: string; box_id: string; attempt_count: number; success_count: number }>(
      'SELECT id, box_id, attempt_count, success_count FROM card_progress ORDER BY id',
    )
    expect(progressBefore).toEqual([
      { id: CARD_1, box_id: 'box-1', attempt_count: 1, success_count: 1 },
      { id: CARD_2, box_id: 'box-1', attempt_count: 1, success_count: 1 },
    ])
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
    expect(await screen.findByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument()
    expect(screen.getByText('Đã tạm dừng. Chạm vào thẻ để tiếp tục.')).toBeInTheDocument()
    expect(speechQueue.items[0]?.cancelled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
    await waitFor(() => expect(speechQueue.items).toHaveLength(2))
    expect(speechQueue.items[1]?.text).toBe('비빔밥')
  })

  it('resumes from the next unplayed card (2 / 2) after exiting mid-deck', async () => {
    const first = await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    await screen.findByText('비빔밥')
    await waitFor(async () => {
      const marks = await database.getAll('SELECT card_id FROM card_check_marks')
      expect(marks).toHaveLength(1)
    })
    first.unmount()

    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    expect(await screen.findByText('김치')).toBeInTheDocument()
    expect(screen.getByText('kim chi')).toBeInTheDocument()
    expect(screen.getByText('Thẻ 2 trên 2')).toBeInTheDocument()
  })

  it('clears auto_play marks and shows the finished screen with Phát lại and Thoát when repeat is false', async () => {
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    await screen.findByText('비빔밥')
    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    speechQueue.items[0]!.resolve('done')

    expect(await screen.findByText('김치')).toBeInTheDocument()
    expect(screen.getByText('Thẻ 2 trên 2')).toBeInTheDocument()
    await waitFor(() => expect(speechQueue.items).toHaveLength(2))
    speechQueue.items[1]!.resolve('done')

    expect(await screen.findByText('Đã phát hết 2 thẻ.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Phát lại' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Thoát' })).toBeInTheDocument()

    await waitFor(async () => {
      expect(await database.getAll("SELECT card_id FROM card_check_marks WHERE source = 'auto_play'")).toEqual([])
    })

    fireEvent.click(screen.getByRole('button', { name: 'Phát lại' }))
    expect(await screen.findByText('비빔밥')).toBeInTheDocument()
    expect(screen.getByText('Thẻ 1 trên 2')).toBeInTheDocument()
  })

  it('stops at the failing card and displays an alert when speak resolves with error', async () => {
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    await screen.findByText('비빔밥')
    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    speechQueue.items[0]!.resolve('error')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Đã dừng vì không đọc được Tiếng Hàn')
    expect(screen.queryByRole('button', { name: 'Tạm dừng' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tiếp tục' })).not.toBeInTheDocument()
    expect(screen.queryByText('김치')).not.toBeInTheDocument()
    expect(speechQueue.items).toHaveLength(1)
  })
})

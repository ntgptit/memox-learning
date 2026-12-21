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

describe('AutoPlayScreen edge cases (live SQLite -> UI)', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
    speechQueue.items = []
  })

  it('restarts after the last card when repeat is enabled', async () => {
    const database = await seedDatabase(true)
    local.current = database
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    await screen.findByText('Thẻ 1 trên 2')
    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    speechQueue.items[0]!.resolve('done')
    await screen.findByText('Thẻ 2 trên 2')
    await waitFor(() => expect(speechQueue.items).toHaveLength(2))
    speechQueue.items[1]!.resolve('done')
    expect(await screen.findByText('Thẻ 1 trên 2')).toBeInTheDocument()
    expect(screen.queryByText('Đã phát hết 2 thẻ.')).not.toBeInTheDocument()
    await waitFor(async () => {
      const marks = await database.getAll<{ card_id: string }>("SELECT card_id FROM card_check_marks WHERE source = 'auto_play'")
      expect(marks.every((mark) => mark.card_id === CARD_1)).toBe(true)
    })
  })

  it('opens a 105-card deck without resetting its position during background loading', async () => {
    const database = await seedDatabase()
    for (let index = 3; index <= 105; index++) {
      const id = `card-extra-${index}`
      await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, OWNER, DECK, STAMP, STAMP])
      await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?), (?, ?, ?, 'second', ?, ?, ?)", [`${id}-1`, OWNER, id, `front ${index}`, STAMP, STAMP, `${id}-2`, OWNER, id, `back ${index}`, STAMP, STAMP])
      await database.execute('INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, created_at, updated_at) VALUES (?, ?, ?, 0, 0, 0, ?, ?)', [id, OWNER, 'box-1', STAMP, STAMP])
    }
    local.current = database
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    expect(await screen.findByText('Thẻ 1 trên 105')).toBeInTheDocument()
    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    expect(screen.getByText('Thẻ 1 trên 105')).toBeInTheDocument()
  })
  it('plays only eligible cards in visible child decks', async () => {
    const database = await seedDatabase()
    await database.execute("INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, is_hidden, created_at, updated_at) VALUES ('visible', ?, ?, 1, 2, 'Visible', 0, ?, ?), ('hidden', ?, ?, 1, 2, 'Hidden', 1, ?, ?)", [OWNER, DECK, STAMP, STAMP, OWNER, DECK, STAMP, STAMP])
    await database.execute("UPDATE cards SET deck_id = 'visible' WHERE id IN (?, ?)", [CARD_1, CARD_2])
    await database.execute('UPDATE card_progress SET is_excluded = 1 WHERE id = ?', [CARD_2])
    await database.execute("INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES ('hidden-card', ?, 'hidden', ?, ?)", [OWNER, STAMP, STAMP])
    await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES ('hidden-side', ?, 'hidden-card', 'first', 'hidden word', ?, ?)", [OWNER, STAMP, STAMP])
    await database.execute("INSERT INTO card_progress (id, owner_id, box_id, is_excluded, created_at, updated_at) VALUES ('hidden-card', ?, 'box-1', 0, ?, ?)", [OWNER, STAMP, STAMP])
    local.current = database
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    expect(await screen.findByText('Thẻ 1 trên 1')).toBeInTheDocument()
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(screen.queryByText('김치')).not.toBeInTheDocument()
    expect(screen.queryByText('hidden word')).not.toBeInTheDocument()
  })

  it('shows the empty state for an empty deck', async () => {
    const database = await seedDatabase()
    await database.execute('DELETE FROM cards')
    local.current = database
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    expect(await screen.findByText('Chưa có thẻ để phát')).toBeInTheDocument()
  })

  it('shows notFound for a missing deck', async () => {
    local.current = await seedDatabase()
    await renderWithRouter(<AutoPlayScreen deckId="missing" />)
    expect(await screen.findByText('Không tìm thấy bộ thẻ này. Có thể nó đã bị xoá hoặc chưa đồng bộ về máy.')).toBeInTheDocument()
  })

  it('pauses playback, resumes and persists the card font', async () => {
    const database = await seedDatabase()
    local.current = database
    await renderWithRouter(<AutoPlayScreen deckId={DECK} />)
    await screen.findByText('Thẻ 1 trên 2')
    await waitFor(() => expect(speechQueue.items).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
    expect(await screen.findByText('Đã tạm dừng. Chạm vào thẻ để tiếp tục.')).toBeInTheDocument()
    expect(speechQueue.items[0]?.cancelled).toBe(true)
    expect(screen.getByText('Thẻ 1 trên 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cỡ chữ thẻ' }))
    const slider = await screen.findByLabelText('Cỡ chữ Tiếng Hàn')
    fireEvent.change(slider, { target: { value: '4' } })
    await waitFor(async () => expect(await database.getOptional("SELECT value FROM user_preferences WHERE key = 'game.card_font'")).toEqual({ value: '{"ko":4}' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
  })
})





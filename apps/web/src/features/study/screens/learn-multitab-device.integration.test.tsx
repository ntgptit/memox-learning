import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { savePreference, type PreferenceKey } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import type { LearnLockStatus } from '../hooks/use-learn-lock'
import { LearnScreen } from './learn-screen'

const local = vi.hoisted(() => ({ current: null as LiveSqliteTestDatabase | null }))
const lockStore = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  let snapshot = { status: 'busy' as LearnLockStatus, epoch: 1 }
  const takeOver = vi.fn(async () => undefined)
  return {
    set(status: LearnLockStatus, epoch = snapshot.epoch) {
      snapshot = { status, epoch }
      for (const listener of [...listeners]) listener()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,
    takeOver,
  }
})

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))
vi.mock('../hooks/use-wake-lock', () => ({ useWakeLock: () => undefined }))
vi.mock('../hooks/use-learn-lock', () => ({
  learnLockName: (ownerId: string, scope: string | { firstLanguageId: number; secondLanguageId: number }) =>
    `studybloom.learn.${ownerId}.${typeof scope === 'string' ? `deck:${scope}` : `root:${scope.firstLanguageId}:${scope.secondLanguageId}`}`,
  useLearnLock: () => {
    const state = useSyncExternalStore(lockStore.subscribe, lockStore.getSnapshot, lockStore.getSnapshot)
    return {
      status: state.status,
      epoch: state.epoch,
      takeOver: lockStore.takeOver,
      mayWrite: () => lockStore.getSnapshot().status === 'held',
    }
  },
}))

const OWNER = 'owner-1'
const DECK_A = '00000000-0000-4000-8000-00000000d001'
const CARD_1 = '00000000-0000-4000-8000-00000000c001'
const STAMP = '2026-01-01T00:00:00.000Z'

async function seedDeck() {
  const database = new LiveSqliteTestDatabase(localSchemaSql())
  await database.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  await database.execute("INSERT INTO study_games (id, code, sort_order, is_real_game) VALUES ('1', 'review', 1, 0)")
  await database.execute('INSERT INTO study_game_settings (id, owner_id, game_id, is_enabled, created_at, updated_at) VALUES (?, ?, 1, 1, ?, ?)', ['gs-1', OWNER, STAMP, STAMP])
  await database.execute("INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES ('box-0', ?, 0, 0, 0, 'move_to_first_box', ?, ?)", [OWNER, STAMP, STAMP])
  await database.execute('INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size, created_at, updated_at) VALUES (?, ?, 0, 10, ?, ?)', [OWNER, OWNER, STAMP, STAMP])
  const hints: PreferenceKey[] = ['game.review.swipe_hint_seen', 'game.speech_rate_hint_seen']
  for (const key of hints) await savePreference(database, OWNER, key, true)
  await database.execute('INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, ?, 0, ?, ?)', [DECK_A, OWNER, 'Bộ đa tab', '', STAMP, STAMP])
  await database.execute('INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [CARD_1, OWNER, DECK_A, STAMP, STAMP])
  await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', '단어', ?, ?)", [`${CARD_1}-1`, OWNER, CARD_1, STAMP, STAMP])
  await database.execute("INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', 'từ vựng', ?, ?)", [`${CARD_1}-2`, OWNER, CARD_1, STAMP, STAMP])
  await database.execute("INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, 'box-0', 0, 0, 0, ?, ?, ?)", [CARD_1, OWNER, STAMP, STAMP, STAMP])
  return database
}

describe('LearnScreen multi-tab lock states', () => {
  beforeEach(() => {
    clearReadCache()
    localStorage.clear()
    lockStore.set('busy', 1)
    lockStore.takeOver.mockReset()
  })

  it('shows busy warning when another tab holds the lock and calls takeOver on click', async () => {
    local.current = await seedDeck()
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('Phiên học này đang mở ở tab khác')).toBeInTheDocument()
    expect(screen.getByText(/Học ở tab này thì tab kia sẽ dừng/)).toBeInTheDocument()
    const takeOverButton = screen.getByRole('button', { name: 'Học ở tab này' })

    lockStore.takeOver.mockImplementationOnce(async () => {
      lockStore.set('held', 2)
    })
    fireEvent.click(takeOverButton)

    await waitFor(() => expect(lockStore.takeOver).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('단어')).toBeInTheDocument()
  })

  it('shows lost warning when another tab steals the lock mid-session and calls takeOver on click', async () => {
    lockStore.set('held', 1)
    local.current = await seedDeck()
    await renderWithRouter(<LearnScreen scope={DECK_A} />)

    expect(await screen.findByText('단어')).toBeInTheDocument()

    act(() => lockStore.set('lost', 1))

    expect(await screen.findByText('Phiên học này đã chuyển sang tab khác')).toBeInTheDocument()
    expect(screen.getByText(/Tab kia đang học tiếp/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Học ở tab này' }))
    expect(lockStore.takeOver).toHaveBeenCalledTimes(1)
  })
})

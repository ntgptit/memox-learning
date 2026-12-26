import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { LearnScreen } from './learn-screen'
import type { LearnSession } from './use-learn-session'

const local = vi.hoisted(() => ({ current: null as unknown }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => local.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'owner-1' } } } }),
}))
vi.mock('@/features/stats', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/features/stats')>()), useStudyTime: () => undefined }))
vi.mock('../hooks/use-wake-lock', () => ({ useWakeLock: () => undefined }))
vi.mock('./use-learn-session', () => ({ useLearnSession: () => completedSession }))
vi.mock('./session-kit', () => ({
  useSessionKit: () => ({
    tools: null,
    cardFont: () => undefined,
    keyboardMode: null,
    hints: { recall: { shown: false, dismiss: () => undefined }, fillRight: { needed: false, neverShow: () => undefined }, forget: { needed: false, markSeen: () => undefined } },
    swipeHint: { shown: false, dismiss: () => undefined },
    edit: { card: null, open: () => undefined, close: () => undefined, save: async () => undefined },
  }),
}))

const nothing = () => undefined
const completedSession: LearnSession = {
  phase: { kind: 'complete', learned: 2, minutes: 3, clean: false },
  deckName: 'Nature',
  state: null,
  cards: new Map(),
  languages: null,
  review: null,
  serial: 0,
  finishing: false,
  saveFailed: false,
  takeOver: nothing,
  moveReview: nothing,
  pairMatch: nothing,
  pickGuess: nothing,
  answerRecall: nothing,
  resolveFill: nothing,
  forgetFill: nothing,
  continueLearning: nothing,
  keepResumed: nothing,
  restart: nothing,
  updateCard: nothing,
  elsewhere: null,
  keepHere: nothing,
  reload: nothing,
  flush: async () => undefined,
}

class WatchedDatabase extends SqliteTestDatabase {
  onChangeWithCallback(): () => void {
    return () => undefined
  }
}

const BOX_MS: Record<number, number> = { 0: 0, 1: 129_600_000, 2: 259_200_000, 3: 604_800_000, 4: 1_209_600_000, 5: 2_592_000_000, 6: 5_184_000_000, 7: 7_776_000_000 }

describe('LearnScreen, end of the round (SCR-C-LEARN-COMPLETE)', () => {
  beforeEach(async () => {
    const database = new WatchedDatabase(localSchemaSql())
    for (const [position, ms] of Object.entries(BOX_MS)) {
      await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, updated_at) VALUES (?, ?, ?, 0, 'move_to_first_box', 'old')", [`box-${position}`, Number(position), ms])
    }
    local.current = database
  })

  it('promises the first review after the interval box 1 holds on the device, not the default day (UI-C-006)', async () => {
    await renderWithRouter(<LearnScreen scope="deck-1" />)
    expect(await screen.findByText(/Lần ôn đầu sau 2 ngày\./)).toBeInTheDocument()
    expect(screen.queryByText(/Lần ôn đầu sau 1 ngày\./)).toBeNull()
  })
})

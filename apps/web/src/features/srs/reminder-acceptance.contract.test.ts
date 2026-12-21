import { createIntl } from 'react-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { LocalNotificationsApi, NotificationPermission, PlannedNotification } from '@/infrastructure/capacitor/local-notifications'
import { MESSAGES } from '@/l10n/messages'

import { localSchemaSql } from '../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../tests/sqlite-test-database'

import { createReminderDeviceState, type StateStorage } from './data/reminder-device-state'
import { hasCompletedStudySession, startReminderLifecycle } from './data/reminder-lifecycle'
import { createReminderReplanner, type ReminderSetting } from './data/reminder-replanner'
import { reminderTexts } from './data/reminder-texts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const OWNER = '00000000-0000-4000-8000-0000000000aa'
const SEEDED: Record<number, number> = { 0: 0, 1: DAY, 2: 2 * DAY, 3: 3 * DAY, 4: 7 * DAY, 5: 14 * DAY, 6: 30 * DAY, 7: 90 * DAY, 100: 0 }

const format = (() => {
  const intl = createIntl({ locale: 'vi', messages: MESSAGES.vi })
  return (id: keyof typeof MESSAGES.vi, values?: Record<string, string | number>) => intl.formatMessage({ id }, values)
})()

function memoryStorage(): StateStorage {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

describe('FEAT-SRS-REMINDER acceptance (host)', () => {
  let database: SqliteTestDatabase
  let clock: Date
  let setting: ReminderSetting
  let permission: NotificationPermission
  let pending: Map<number, PlannedNotification>
  let deviceState: ReturnType<typeof createReminderDeviceState>
  let activeListeners: ((active: boolean) => void)[]
  let sourceListeners: (() => void)[]
  const logger = { error: vi.fn(), warn: vi.fn() }

  const notifications: LocalNotificationsApi = {
    available: true,
    permission: async () => permission,
    requestPermission: async () => permission,
    ensureChannel: async () => undefined,
    pendingIds: async () => [...pending.keys()],
    cancel: async (ids) => {
      for (const id of ids) pending.delete(id)
    },
    schedule: async (planned) => {
      if (permission !== 'granted') return 'denied'
      for (const notification of planned) pending.set(notification.id, notification)
      return 'scheduled'
    },
    onTap: () => () => undefined,
    delivered: async () => [],
    removeDelivered: async () => undefined,
  }

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    clock = new Date(2026, 10, 14, 10, 0)
    setting = { enabled: true, windows: [{ start: '08:00', end: '21:00' }] }
    permission = 'granted'
    pending = new Map()
    deviceState = createReminderDeviceState(memoryStorage())
    activeListeners = []
    sourceListeners = []
    logger.error.mockClear()
    await boxes(SEEDED)
  })

  async function boxes(intervals: Record<number, number>) {
    await database.execute('DELETE FROM srs_boxes')
    for (const [position, interval] of Object.entries(intervals)) {
      await database.execute(
        "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, 0, 'move_to_first_box', '2026-01-01')",
        [`box-${position}`, Number(position), interval],
      )
    }
  }
  async function deck(id: string, name: string, options: { parent?: string; hidden?: boolean; created?: string } = {}) {
    await database.execute("INSERT INTO decks (id, parent_id, first_name, second_name, is_hidden, created_at) VALUES (?, ?, ?, '', ?, ?)", [
      id,
      options.parent ?? null,
      name,
      options.hidden ? 1 : 0,
      options.created ?? id,
    ])
  }
  async function card(id: string, deckId: string, dueIn: number, options: { box?: number; excluded?: boolean } = {}) {
    const box = options.box ?? 1
    const interval = (await database.getOptional<{ ms: number }>('SELECT review_interval_ms AS ms FROM srs_boxes WHERE position = ?', [box]))?.ms ?? 0
    await database.execute('INSERT INTO cards (id, deck_id, created_at) VALUES (?, ?, ?)', [id, deckId, id])
    await database.execute('INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded, last_answered_at) VALUES (?, ?, 1, 1, ?, ?)', [
      id,
      `box-${box}`,
      options.excluded ? 1 : 0,
      new Date(clock.getTime() + dueIn - interval).toISOString(),
    ])
  }

  function openApp() {
    const replanner = createReminderReplanner({
      ownerId: OWNER,
      database,
      notifications,
      deviceState,
      readSetting: async () => setting,
      texts: () => reminderTexts(format),
      now: () => clock,
      logger,
    })
    let last: Promise<void> = Promise.resolve()
    const tracked = {
      replan: () => (last = replanner.replan()),
      reconcileTray: () => (last = replanner.reconcileTray()),
      cancel: () => (last = replanner.cancel()),
      dispose: () => replanner.dispose(),
    }
    const stop = startReminderLifecycle({
      replanner: tracked,
      deviceState,
      onActiveChange: (listener) => (activeListeners.push(listener), () => undefined),
      onSourceChange: (listener) => (sourceListeners.push(listener), () => undefined),
      onSessionChange: () => () => undefined,
      setTimer: (run) => {
        run()
        return () => undefined
      },
      hasCompletedSession: () => hasCompletedStudySession(database),
      permission: notifications.permission,
      requestPermission: notifications.requestPermission,
      now: () => clock,
      logger,
    })
    const setActive = async (active: boolean) => {
      for (const listener of activeListeners) listener(active)
      await last
    }
    return {
      stop,
      background: () => setActive(false),
      foreground: () => setActive(true),
      async dataLanded() {
        for (const listener of sourceListeners) listener()
        await last
      },
    }
  }
  const pendingNow = () => [...pending.values()].sort((a, b) => a.at.getTime() - b.at.getTime())
  const advance = (ms: number) => void (clock = new Date(clock.getTime() + ms))

  it('TC-SREM-010 / TC-SRS-040 (changed by M41 3.4): going to the background notifies five minutes after the last interaction for the overdue cards of every root deck', async () => {
    await deck('a', 'Tiếng Hàn', { created: '1' })
    await deck('b', 'Travel', { created: '2' })
    await card('a1', 'a', -2 * HOUR)
    await card('a2', 'a', -30 * MINUTE)
    await card('b1', 'b', -10 * MINUTE)
    const app = openApp()
    await app.background()
    expect(pendingNow()).toEqual([
      expect.objectContaining({
        at: new Date(clock.getTime() + 5 * MINUTE),
        title: '3 thẻ cần ôn trong 2 bộ',
        body: 'Tiếng Hàn: 2 thẻ\nTravel: 1 thẻ',
        extra: expect.objectContaining({ kind: 'srs-reminder', ownerId: OWNER }),
      }),
    ])
  })

  it('TC-SREM-006 (changed by M41 3.4): opening the app keeps the schedule, records the visit and re-plans from five minutes after it', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 3 * HOUR)
    const app = openApp()
    await app.background()
    const planned = pendingNow()
    expect(planned).toHaveLength(1)
    advance(HOUR)
    await app.foreground()
    expect(pendingNow().map((n) => n.at)).toEqual(planned.map((n) => n.at))
    expect(deviceState.read().lastVisitAt).toEqual(clock)
  })

  it('TC-SREM-011: nothing is pending while the app is open, with reminders off, or without any deck', async () => {
    const app = openApp()
    await app.dataLanded()
    expect(pendingNow()).toEqual([])
    await app.background()
    expect(pendingNow()).toEqual([])
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', -HOUR)
    setting = { ...setting, enabled: false }
    await app.dataLanded()
    expect(pendingNow()).toEqual([])
  })

  it('TC-SREM-001 / TC-SREM-021 c: switching reminders off clears the schedule', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 2 * HOUR)
    const app = openApp()
    await app.background()
    expect(pendingNow()).toHaveLength(1)
    setting = { ...setting, enabled: false }
    await app.dataLanded()
    expect(pendingNow()).toEqual([])
  })

  async function threeCardsDueIn10To30Minutes() {
    await deck('a', 'Tiếng Hàn')
    for (const [index, minutes] of [10, 20, 30].entries()) await card(`a${index}`, 'a', minutes * MINUTE)
  }
  const offsets = () => pendingNow().map((n) => n.at.getTime() - clock.getTime())

  it('TC-SREM-004 a: with the seeded day intervals notifications are at least 60 minutes apart', async () => {
    await threeCardsDueIn10To30Minutes()
    const app = openApp()
    await app.background()
    expect(offsets()).toEqual([10 * MINUTE + 1, 70 * MINUTE + 1])
  })

  it('TC-SREM-004 b / TC-SREM-007 b: a box of 45 minutes brings the spacing down to 5 minutes', async () => {
    await boxes({ ...SEEDED, 1: 45 * MINUTE })
    await threeCardsDueIn10To30Minutes()
    const app = openApp()
    await app.background()
    expect(offsets()).toEqual([10 * MINUTE + 1, 20 * MINUTE + 1, 30 * MINUTE + 1])
  })

  it('TC-SREM-012 (M41 3.4): a card due now waits for five minutes after the last interaction', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('due-now', 'a', 0)
    const app = openApp()
    await app.background()
    expect(pendingNow().map((n) => n.at.getTime() - clock.getTime())).toEqual([5 * MINUTE])
    expect(pendingNow()[0]?.title).toBe('1 thẻ cần ôn trong 1 bộ')
  })

  it('TC-SREM-013: no reminder at or after 22 days without opening the app', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('soon', 'a', 21 * DAY)
    await card('late', 'a', 22 * DAY)
    const app = openApp()
    await app.background()
    expect(pendingNow().map((n) => n.at.getTime() - clock.getTime())).toEqual([21 * DAY + 1])
  })

  it('TC-SREM-014 / TC-SREM-021 a: a shown notification is not repeated for the same cards; a newer due card notifies again with them', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', -HOUR)
    const app = openApp()
    await app.background()
    expect(pendingNow()).toHaveLength(1)
    advance(10 * MINUTE)
    await app.dataLanded()
    expect(pendingNow()).toEqual([])
    await card('a2', 'a', 2 * HOUR)
    await app.dataLanded()
    expect(pendingNow()).toEqual([expect.objectContaining({ title: '2 thẻ cần ôn trong 1 bộ' })])
  })

  it('TC-SREM-015 (changed): without the permission nothing is scheduled and nothing counts as notified', async () => {
    permission = 'denied'
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', -HOUR)
    const app = openApp()
    await app.background()
    expect(pendingNow()).toEqual([])
    expect(deviceState.lastNotifiedAt(clock, OWNER)).toBeNull()
    permission = 'granted'
    await app.dataLanded()
    expect(pendingNow()).toHaveLength(1)
  })

  it('TC-SREM-016: a failing database read keeps the previous schedule and is logged', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 3 * HOUR)
    const app = openApp()
    await app.background()
    const before = pendingNow()
    vi.spyOn(database, 'getAll').mockRejectedValueOnce(new Error('disk I/O error'))
    await app.dataLanded()
    expect(pendingNow()).toEqual(before)
    expect(logger.error).toHaveBeenCalledWith('re-planning review reminders failed', expect.any(Error))
  })

  it('TC-SREM-017: a hidden root deck counts with its sub-decks, excluded cards do not', async () => {
    await deck('r', 'Ẩn', { hidden: true })
    await deck('s', 'Con', { parent: 'r' })
    await card('r1', 'r', -HOUR)
    await card('s1', 's', -HOUR)
    await card('s2', 's', -HOUR)
    await card('s3', 's', -DAY, { excluded: true })
    const app = openApp()
    await app.background()
    expect(pendingNow()).toEqual([expect.objectContaining({ body: 'Ẩn: 3 thẻ' })])
  })

  it('TC-SREM-022 (changed by MDEC-006): a card due at night waits for the start of the window', async () => {
    clock = new Date(2026, 10, 14, 22, 0)
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 2 * HOUR)
    await card('a2', 'a', 5 * HOUR)
    const app = openApp()
    await app.background()
    expect(pendingNow()).toEqual([expect.objectContaining({ at: new Date(2026, 10, 15, 8, 0), title: '2 thẻ cần ôn trong 1 bộ' })])
  })
})

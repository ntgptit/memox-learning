import { createIntl } from 'react-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { localNotifications, type DeliveredNotification, type LocalNotificationsApi, type PlannedNotification } from '@/infrastructure/capacitor/local-notifications'
import { MESSAGES, type AppLocale, type MessageId } from '@/l10n/messages'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { dueAt } from '../domain/card-state'
import { createReminderDeviceState, type StateStorage } from './reminder-device-state'
import { createReminderReplanner, planningInstant, reminderDecks, type ReminderSetting } from './reminder-replanner'
import { REMINDER_ID_FIRST } from './reminder-scheduler'
import { reminderTexts } from './reminder-texts'
import { selectReminderDueCards } from './statements'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const INTERVALS: Record<number, number> = { 0: 0, 1: DAY, 2: 2 * DAY, 3: 3 * DAY, 4: 7 * DAY, 5: 14 * DAY, 6: 30 * DAY, 7: 90 * DAY, 100: 0 }
const NOW = new Date(2026, 10, 14, 10, 0)
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString()
const OWNER = '00000000-0000-4000-8000-0000000000aa'
const slotOf = (at: Date) => ({ slotAt: at.getTime(), triggerDueAt: at.getTime() - HOUR, total: 1, decks: [] })

function format(locale: AppLocale) {
  const intl = createIntl({ locale, messages: MESSAGES[locale] })
  return (id: MessageId, values?: Record<string, string | number>) => intl.formatMessage({ id }, values)
}

function fakeNotifications() {
  const pending = new Map<number, PlannedNotification>()
  const tray: DeliveredNotification[] = []
  const api: LocalNotificationsApi = {
    available: true,
    permission: async () => 'granted',
    requestPermission: async () => 'granted',
    ensureChannel: async () => undefined,
    pendingIds: async () => [...pending.keys()],
    cancel: async (ids) => {
      for (const id of ids) pending.delete(id)
    },
    schedule: async (notifications) => {
      for (const notification of notifications) pending.set(notification.id, notification)
      return 'scheduled'
    },
    onTap: () => () => undefined,
    delivered: async () => [...tray],
    removeDelivered: async (ids) => {
      for (const id of ids) tray.splice(tray.findIndex((shown) => shown.id === id), 1)
    },
  }
  return { api, pending, tray }
}

function memoryStorage(): StateStorage {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

describe('review reminder re-planner (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let setting: ReminderSetting
  let notifications: ReturnType<typeof fakeNotifications>
  let deviceState: ReturnType<typeof createReminderDeviceState>
  const logger = { error: vi.fn() }

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    setting = { enabled: true, windows: [{ start: '08:00', end: '21:00' }] }
    notifications = fakeNotifications()
    deviceState = createReminderDeviceState(memoryStorage())
    logger.error.mockClear()
    for (const [position, interval] of Object.entries(INTERVALS)) {
      await database.execute(
        "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at) VALUES (?, ?, ?, 0, 'move_to_first_box', '2026-01-01')",
        [`box-${position}`, Number(position), interval],
      )
    }
  })

  async function deck(id: string, name: string, options: { parent?: string; hidden?: boolean; created?: string; secondName?: string } = {}) {
    await database.execute('INSERT INTO decks (id, parent_id, first_name, second_name, is_hidden, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
      id,
      options.parent ?? null,
      name,
      options.secondName ?? '',
      options.hidden ? 1 : 0,
      options.created ?? id,
    ])
  }
  async function card(id: string, deckId: string, box: number, lastAnsweredAt: string, excluded = false) {
    await database.execute('INSERT INTO cards (id, deck_id, created_at) VALUES (?, ?, ?)', [id, deckId, id])
    await database.execute('INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded, last_answered_at) VALUES (?, ?, 1, 1, ?, ?)', [
      id,
      `box-${box}`,
      excluded ? 1 : 0,
      lastAnsweredAt,
    ])
  }
  const replanner = (locale: AppLocale = 'vi', api: LocalNotificationsApi = notifications.api, now: () => Date = () => NOW) =>
    createReminderReplanner({ ownerId: OWNER, database, notifications: api, deviceState, readSetting: async () => setting, texts: () => reminderTexts(format(locale)), now, logger })
  const scheduledAt = () => deviceState.read().slots.map((slot) => new Date(slot.slotAt))

  it('reads the due instants of learning cards per root deck exactly as dueAt does, hidden decks in, excluded cards out', async () => {
    await deck('a', 'Tiếng Hàn', { created: '1' })
    await deck('a-sub', 'Hidden sub', { parent: 'a', hidden: true })
    await deck('b', '', { secondName: 'Korean', created: '2' })
    const states: [string, string, number, string][] = [
      ['c1', 'a', 1, ago(2 * DAY)],
      ['c2', 'a-sub', 3, ago(HOUR)],
      ['c3', 'b', 7, ago(DAY)],
      ['new', 'a', 0, ago(DAY)],
      ['learned', 'a', 100, ago(DAY)],
    ]
    for (const [id, deckId, box, last] of states) await card(id, deckId, box, last)
    await card('excluded', 'b', 1, ago(5 * DAY), true)

    const decks = reminderDecks(await database.getAll(selectReminderDueCards.sql))
    const expected = (box: number, last: string) => dueAt({ isExcluded: false, boxPosition: box as 1, reviewIntervalMs: INTERVALS[box]!, progressPercent: 0, lastAnsweredAt: last })
    expect(decks).toEqual([
      { id: 'a', name: 'Tiếng Hàn', dueAt: [expected(1, ago(2 * DAY)), expected(3, ago(HOUR))] },
      { id: 'b', name: 'Korean', dueAt: [expected(7, ago(DAY))] },
    ])
  })

  it('gives one notification for two decks with overdue cards, worded with plurals in vi and en (TC-SREM-019)', async () => {
    await deck('a', 'Tiếng Hàn', { created: '1' })
    await deck('b', 'Tiếng Anh', { created: '2' })
    await card('a1', 'a', 1, ago(DAY + 3 * HOUR))
    await card('a2', 'a', 1, ago(DAY + HOUR))
    await card('b1', 'b', 1, ago(DAY + 2 * HOUR))

    await replanner('vi').replan()
    expect([...notifications.pending.values()]).toEqual([
      expect.objectContaining({ id: REMINDER_ID_FIRST, at: NOW, title: '3 thẻ cần ôn trong 2 bộ', body: 'Tiếng Hàn: 2 thẻ\nTiếng Anh: 1 thẻ', extra: { kind: 'srs-reminder', ownerId: OWNER, slotAt: String(NOW.getTime()), triggerDueAt: expect.any(String) } }),
    ])
    expect(scheduledAt()).toEqual([NOW])

    await deck('c', 'Tiếng Nhật', { created: '3' })
    await deck('d', 'Tiếng Pháp', { created: '4' })
    await card('c1', 'c', 1, ago(DAY + HOUR))
    await card('d1', 'd', 1, ago(DAY + HOUR))
    deviceState = createReminderDeviceState(memoryStorage())
    await replanner('en').replan()
    const [english] = notifications.pending.values()
    expect(english?.title).toBe('5 cards to review in 4 decks')
    expect(english?.body).toBe('Tiếng Hàn: 2 cards\nTiếng Anh: 1 card\nTiếng Nhật: 1 card\nand 1 more deck')
  })

  it('leaves the previous schedule and device state when the database throws, and logs (TC-SREM-016)', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const planner = replanner()
    await planner.replan()
    const before = { pending: [...notifications.pending.values()], state: deviceState.read() }

    vi.spyOn(database, 'getAll').mockRejectedValueOnce(new Error('disk I/O error'))
    await expect(planner.replan()).resolves.toBeUndefined()
    expect([...notifications.pending.values()]).toEqual(before.pending)
    expect(deviceState.read()).toEqual(before.state)
    expect(logger.error).toHaveBeenCalledWith('re-planning review reminders failed', expect.any(Error))
  })

  it('clears the schedule and plans nothing when reminders are off', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const planner = replanner()
    await planner.replan()
    expect(notifications.pending.size).toBe(1)
    setting = { ...setting, enabled: false }
    const read = vi.spyOn(database, 'getAll')
    await planner.replan()
    expect(notifications.pending.size).toBe(0)
    expect(read).not.toHaveBeenCalled()
  })

  it('runs overlapping calls one after another, so the last call decides the schedule', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const planner = replanner()
    const first = planner.replan()
    setting = { ...setting, enabled: false }
    const second = planner.replan()
    await Promise.all([first, second])
    expect(notifications.pending.size).toBe(0)

    setting = { ...setting, enabled: true }
    const third = planner.replan()
    const cancel = planner.cancel()
    await Promise.all([third, cancel])
    expect(notifications.pending.size).toBe(0)
  })

  it('a cancelled instant is never taken as the last notification', async () => {
    const at = (hour: number, minute: number) => new Date(2026, 10, 14, hour, minute)
    deviceState.recordScheduled([slotOf(at(9, 30))], at(9, 0), OWNER)
    let clock = at(9, 10)
    const planner = createReminderReplanner({ ownerId: OWNER, database, notifications: notifications.api, deviceState, readSetting: async () => setting, texts: () => reminderTexts(format('vi')), now: () => clock, logger })
    await planner.cancel()
    clock = at(9, 40)
    expect(deviceState.lastNotifiedAt(at(9, 40), OWNER)).toBeNull()
  })

  it('an instant that passed while in the background still counts', async () => {
    const at = (hour: number, minute: number) => new Date(2026, 10, 14, hour, minute)
    deviceState.recordScheduled([slotOf(at(9, 30))], at(9, 0), OWNER)
    const planner = createReminderReplanner({ ownerId: OWNER, database, notifications: notifications.api, deviceState, readSetting: async () => setting, texts: () => reminderTexts(format('vi')), now: () => at(9, 45), logger })
    await planner.cancel()
    expect(deviceState.lastNotifiedAt(at(9, 50), OWNER)).toEqual(at(9, 30))
  })

  it('a disposed replanner never touches the schedule', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    let release: (value: ReminderSetting) => void = () => undefined
    const slow = new Promise<ReminderSetting>((resolve) => (release = resolve))
    const schedule = vi.spyOn(notifications.api, 'schedule')
    const planner = createReminderReplanner({ ownerId: OWNER, database, notifications: notifications.api, deviceState, readSetting: () => slow, texts: () => reminderTexts(format('vi')), now: () => NOW, logger })
    const pending = planner.replan()
    planner.dispose()
    release(setting)
    await pending
    await planner.cancel()
    expect(schedule).not.toHaveBeenCalled()
    expect(scheduledAt()).toEqual([])
  })

  it('a new account waits for the old replanner already scheduling, so its cancel removes what the old one wrote', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    let release: () => void = () => undefined
    let channelAsked: () => void = () => undefined
    const asked = new Promise<void>((resolve) => (channelAsked = resolve))
    const api: LocalNotificationsApi = {
      ...notifications.api,
      ensureChannel: () => {
        channelAsked()
        return new Promise<void>((resolve) => (release = resolve))
      },
    }
    const previousAccount = replanner('vi', api)
    const scheduling = previousAccount.replan()
    await asked
    previousAccount.dispose()
    const nextAccount = replanner('vi', api)
    const cancelling = nextAccount.cancel()
    release()
    await Promise.all([scheduling, cancelling])
    expect([...notifications.pending.keys()]).toEqual([])
    expect(scheduledAt()).toEqual([])
  })

  function channelGate() {
    let release: () => void = () => undefined
    let channelAsked: () => void = () => undefined
    const asked = new Promise<void>((resolve) => (channelAsked = resolve))
    const api: LocalNotificationsApi = {
      ...notifications.api,
      ensureChannel: () => {
        channelAsked()
        return new Promise<void>((resolve) => (release = resolve))
      },
    }
    return { api, asked, release: () => release() }
  }

  it('signing out while scheduling still runs the queued cancel, so no reminder of the old account stays', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const gate = channelGate()
    const account = replanner('vi', gate.api)
    const scheduling = account.replan()
    await gate.asked
    const cancelling = account.cancel()
    const disposing = account.dispose()
    gate.release()
    await Promise.all([scheduling, cancelling, disposing])
    expect([...notifications.pending.keys()]).toEqual([])
    expect(scheduledAt()).toEqual([])
  })

  it('signing out cancels the reminders even when no cancel was queued', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const gate = channelGate()
    const account = replanner('vi', gate.api)
    const scheduling = account.replan()
    await gate.asked
    const disposing = account.dispose()
    gate.release()
    await Promise.all([scheduling, disposing])
    expect([...notifications.pending.keys()]).toEqual([])
  })

  it('a new account that signs out before the old one finished scheduling leaves no reminder', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const gate = channelGate()
    const previousAccount = replanner('vi', gate.api)
    const scheduling = previousAccount.replan()
    await gate.asked
    const previousGone = previousAccount.dispose()
    const nextAccount = replanner('vi', gate.api)
    const cancelling = nextAccount.cancel()
    const nextGone = nextAccount.dispose()
    gate.release()
    await Promise.all([scheduling, previousGone, cancelling, nextGone])
    expect([...notifications.pending.keys()]).toEqual([])
    expect(scheduledAt()).toEqual([])
  })

  it('a disposed replanner never plans again', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const account = replanner()
    await account.dispose()
    await account.replan()
    expect([...notifications.pending.keys()]).toEqual([])
  })

  it('does nothing on the web, not even a database read', async () => {
    const read = vi.spyOn(database, 'getAll')
    await replanner('vi', localNotifications).replan()
    expect(read).not.toHaveBeenCalled()
    expect(scheduledAt()).toEqual([])
  })

  it('plans nothing earlier than five minutes after the last interaction on this device (M41 3.4)', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    deviceState.recordVisit(new Date(NOW.getTime() - 2 * 60_000))
    await replanner().replan()
    expect(scheduledAt()).toEqual([new Date(NOW.getTime() + 3 * 60_000)])
  })

  it('takes the reminder the server wrote and synced as the last notification, so the device does not repeat it', async () => {
    await deck('a', 'Tiếng Hàn')
    await card('a1', 'a', 1, ago(DAY + HOUR))
    const payload = JSON.stringify({ trigger_due_at: NOW.getTime() - HOUR, slot_at: NOW.getTime() - 10 * 60_000, total: 1 })
    await database.execute(
      "INSERT INTO notifications (id, recipient_id, category, kind, actionable, counts_badge, payload, count, created_at, updated_at) VALUES ('n1', ?, 'study', 'srs.review_reminder', 0, 1, ?, 1, ?, ?)",
      [OWNER, payload, ago(10 * 60_000), ago(10 * 60_000)],
    )
    await database.execute(
      "INSERT INTO notifications (id, recipient_id, category, kind, actionable, counts_badge, payload, count, created_at, updated_at) VALUES ('n2', 'someone-else', 'study', 'srs.review_reminder', 0, 1, ?, 1, ?, ?)",
      [JSON.stringify({ slot_at: NOW.getTime() + 1 }), ago(0), ago(0)],
    )
    await replanner().replan()
    expect(notifications.pending.size).toBe(0)
  })

  it('reports the reminders of the account left in the tray as Delivered, and keeps only the newest there', async () => {
    const older = new Date(NOW.getTime() - 2 * HOUR)
    const newer = new Date(NOW.getTime() - HOUR)
    deviceState.recordScheduled([slotOf(older), slotOf(newer)], new Date(NOW.getTime() - 3 * HOUR), OWNER)
    for (const [index, at] of [older, newer].entries()) {
      notifications.tray.push({ id: REMINDER_ID_FIRST + index, extra: { kind: 'srs-reminder', ownerId: OWNER, slotAt: String(at.getTime()), triggerDueAt: String(at.getTime() - HOUR) } })
    }
    await replanner().replan()
    expect(notifications.tray.map((shown) => shown.id)).toEqual([REMINDER_ID_FIRST + 1])
    const queued = database.raw.prepare("SELECT data FROM ps_crud WHERE data LIKE '%srs_reminder_receipts_queue%'").all() as { data: string }[]
    expect(queued.map((row) => (JSON.parse(row.data) as { data: { kind: string; slot_at: number } }).data)).toEqual([
      expect.objectContaining({ kind: 'delivered', slot_at: older.getTime() }),
      expect.objectContaining({ kind: 'delivered', slot_at: newer.getTime() }),
    ])
  })

  it('treats a last interaction in the future (clock set back) as now, so reminders are not pushed out', () => {
    expect(planningInstant(NOW, new Date(NOW.getTime() + DAY))).toEqual(new Date(NOW.getTime() + 5 * 60_000))
    expect(planningInstant(NOW, null)).toEqual(NOW)
  })
})

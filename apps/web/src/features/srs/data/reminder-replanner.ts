import type { LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'
import { queryAll, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { deviceTimeZone } from '@/shared/lib/dates'
import { deckDisplayName } from '@/shared/lib/deck-name'
import type { SqlExecutor } from '@/shared/lib/sql-database'
import type { Logger } from '@/shared/logging/logger'

import { dueAt } from '../domain/card-state'
import type { SrsBoxPosition } from '../domain/box-position'
import { reminderPlan, type ReminderDeck } from '../domain/reminder-plan'
import { reminderWindowsFrom, type ReminderWindowSetting } from '../domain/reminder-setting'
import type { ReminderDeviceState, ReminderSlot } from './reminder-device-state'
import { queueReminderReceipt } from './reminder-receipt-repository'
import { cancelReminders, replaceReminders } from './reminder-scheduler'
import type { ReminderTexts } from './reminder-texts'
import { reconcileReminderTray } from './reminder-tray'
import { selectLatestReminderSlot, selectReminderDueCards, selectSmallestLearningInterval, type ReminderDueCardRow } from './statements'

export const REMINDER_LOCAL_ACTIVE_MS = 5 * 60_000

export interface ReminderSetting {
  enabled: boolean
  windows: readonly ReminderWindowSetting[]
}

export interface ReminderReplannerDeps {
  ownerId: string
  database: Pick<SqlExecutor, 'getAll' | 'getOptional' | 'execute'>
  notifications: LocalNotificationsApi
  deviceState: ReminderDeviceState
  readSetting: () => Promise<ReminderSetting>
  texts: () => ReminderTexts
  now: () => Date
  timeZone?: () => string
  logger: Pick<Logger, 'error'>
}

export interface ReminderReplanner {
  replan(): Promise<void>
  reconcileTray(): Promise<void>
  cancel(): Promise<void>
  dispose(): Promise<void>
}

export function reminderDecks(rows: readonly ReminderDueCardRow[]): ReminderDeck[] {
  const decks = new Map<string, { id: string; name: string; dueAt: Date[] }>()
  for (const row of rows) {
    const due = dueAt({
      isExcluded: row.is_excluded === 1,
      boxPosition: row.position as SrsBoxPosition,
      reviewIntervalMs: row.review_interval_ms,
      progressPercent: 0,
      lastAnsweredAt: row.last_answered_at,
    })
    if (due === null) continue
    let deck = decks.get(row.root_id)
    if (deck === undefined) {
      deck = { id: row.root_id, name: deckDisplayName({ firstName: row.first_name ?? '', secondName: row.second_name ?? '' }), dueAt: [] }
      decks.set(row.root_id, deck)
    }
    deck.dueAt.push(due)
  }
  return [...decks.values()]
}

const deviceQueues = new WeakMap<LocalNotificationsApi, Promise<void>>()

function latest(a: Date | null, b: Date | null): Date | null {
  if (a === null) return b
  if (b === null) return a
  return a.getTime() >= b.getTime() ? a : b
}

export function planningInstant(now: Date, lastVisitAt: Date | null): Date {
  const activeUntil = lastVisitAt === null ? 0 : Math.min(lastVisitAt.getTime(), now.getTime()) + REMINDER_LOCAL_ACTIVE_MS
  return new Date(Math.max(now.getTime(), activeUntil))
}

export function createReminderReplanner(deps: ReminderReplannerDeps): ReminderReplanner {
  let disposed = false
  const serialize = (work: () => Promise<void>, failure: string, runsAfterDispose: boolean): Promise<void> => {
    const previous = deviceQueues.get(deps.notifications) ?? Promise.resolve()
    const run = previous.then(() => (disposed && !runsAfterDispose ? undefined : work())).catch((error: unknown) => deps.logger.error(failure, error))
    deviceQueues.set(deps.notifications, run)
    return run
  }

  const cancelNow = async () => {
    await cancelReminders(deps.notifications)
    deps.deviceState.recordScheduled([], deps.now(), deps.ownerId)
  }

  const reconcileNow = async () => {
    if (!deps.notifications.available) return
    await reconcileReminderTray({
      notifications: deps.notifications,
      deviceState: deps.deviceState,
      ownerId: deps.ownerId,
      queueReceipt: (receipt) => queueReminderReceipt(deps.database, receipt),
      now: deps.now,
    })
  }

  const replanNow = async () => {
    if (!deps.notifications.available) return
    const setting = await deps.readSetting()
    if (disposed) return
    if (!setting.enabled) {
      await cancelReminders(deps.notifications)
      if (disposed) return
      deps.deviceState.recordScheduled([], deps.now(), deps.ownerId)
      await reconcileNow()
      return
    }
    const now = deps.now()
    const [rows, smallest, synced] = await Promise.all([
      queryAll(deps.database, selectReminderDueCards, []),
      queryOptional(deps.database, selectSmallestLearningInterval, []),
      queryOptional(deps.database, selectLatestReminderSlot, [deps.ownerId, now.getTime()]),
    ])
    if (disposed) return
    const device = deps.deviceState.read()
    const syncedAt = synced?.slot_at === null || synced?.slot_at === undefined ? null : new Date(synced.slot_at)
    const plan = reminderPlan({
      now: planningInstant(now, device.lastVisitAt),
      timeZone: (deps.timeZone ?? deviceTimeZone)(),
      enabled: true,
      windows: reminderWindowsFrom(setting.windows),
      decks: reminderDecks(rows),
      smallestIntervalMs: smallest?.smallest_ms ?? null,
      lastVisitAt: device.lastVisitAt,
      lastNotifiedAt: latest(deps.deviceState.lastNotifiedAt(now, deps.ownerId), syncedAt),
    })
    const texts = deps.texts()
    if (disposed) return
    const result = await replaceReminders(
      deps.notifications,
      plan.map((notification) => ({ at: notification.at, triggerDueAt: notification.triggerDueAt, title: texts.title(notification), body: texts.body(notification) })),
      texts.channel,
      deps.ownerId,
    )
    if (disposed) return
    const slots: ReminderSlot[] =
      result.outcome === 'scheduled'
        ? plan.map((notification) => ({ slotAt: notification.at.getTime(), triggerDueAt: notification.triggerDueAt.getTime(), total: notification.total, decks: notification.decks }))
        : []
    deps.deviceState.recordScheduled(slots, now, deps.ownerId)
    await reconcileNow()
  }

  return {
    replan: () => serialize(replanNow, 're-planning review reminders failed', false),
    reconcileTray: () => serialize(reconcileNow, 'reconciling delivered review reminders failed', false),
    cancel: () => serialize(cancelNow, 'cancelling review reminders failed', true),
    dispose: () => {
      disposed = true
      return serialize(cancelNow, 'cancelling review reminders failed', true)
    },
  }
}

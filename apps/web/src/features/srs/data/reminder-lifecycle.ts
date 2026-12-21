import type { NotificationPermission } from '@/infrastructure/capacitor/local-notifications'
import { queryOptional } from '@/infrastructure/powersync/sql-statement'
import type { SqlExecutor } from '@/shared/lib/sql-database'
import type { Logger } from '@/shared/logging/logger'

import type { ReminderDeviceState } from './reminder-device-state'
import { REMINDER_LOCAL_ACTIVE_MS, type ReminderReplanner } from './reminder-replanner'
import { selectHasCompletedSession } from './statements'

export const REMINDER_SOURCE_TABLES = ['card_progress', 'srs_boxes', 'cards', 'decks', 'user_preferences', 'notifications'] as const
export const REMINDER_SESSION_TABLES = ['study_sessions'] as const
export const REMINDER_REPLAN_THROTTLE_MS = 2_000
export const REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS = 30_000
export const REMINDER_VISIT_THROTTLE_MS = 2 * 60_000

type Unsubscribe = () => void

export interface ReminderLifecycleDeps {
  replanner: ReminderReplanner
  deviceState: ReminderDeviceState
  onActiveChange: (listener: (active: boolean) => void) => Unsubscribe
  onSourceChange: (listener: () => void) => Unsubscribe
  onSessionChange: (listener: () => void) => Unsubscribe
  onInteraction?: (listener: () => void) => Unsubscribe
  setTimer?: (run: () => void, delayMs: number) => Unsubscribe
  hasCompletedSession: () => Promise<boolean>
  permission: () => Promise<NotificationPermission>
  requestPermission: () => Promise<NotificationPermission>
  now: () => Date
  logger: Pick<Logger, 'warn'>
}

function timeout(run: () => void, delayMs: number): Unsubscribe {
  const timer = setTimeout(run, delayMs)
  return () => clearTimeout(timer)
}

function earliestPendingSlot(deviceState: ReminderDeviceState, now: Date): number | null {
  const pending = deviceState.read().slots.filter((slot) => slot.slotAt > now.getTime())
  return pending.length === 0 ? null : Math.min(...pending.map((slot) => slot.slotAt))
}

export function startReminderLifecycle(deps: ReminderLifecycleDeps): Unsubscribe {
  const setTimer = deps.setTimer ?? timeout
  let active = true
  let asking = false
  let cancelFold: Unsubscribe | null = null

  const replanNow = () => {
    cancelFold?.()
    cancelFold = null
    void deps.replanner.replan()
  }

  const foldReplan = () => {
    cancelFold?.()
    cancelFold = setTimer(replanNow, REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS)
  }

  const opened = () => {
    deps.deviceState.recordVisit(deps.now())
    replanNow()
  }

  const interacted = () => {
    const now = deps.now()
    const lastVisitAt = deps.deviceState.read().lastVisitAt
    const elapsed = lastVisitAt === null ? Number.POSITIVE_INFINITY : now.getTime() - lastVisitAt.getTime()
    if (elapsed >= 0 && elapsed < REMINDER_VISIT_THROTTLE_MS) return
    deps.deviceState.recordVisit(now)
    const earliest = earliestPendingSlot(deps.deviceState, now)
    if (earliest !== null && earliest < now.getTime() + REMINDER_LOCAL_ACTIVE_MS) replanNow()
  }

  const askPermissionOnce = async () => {
    if (asking || deps.deviceState.read().permissionAsked) return
    asking = true
    try {
      if (!(await deps.hasCompletedSession())) return
      if ((await deps.permission()) !== 'prompt') {
        deps.deviceState.recordPermissionAsked()
        return
      }
      deps.deviceState.recordPermissionAsked()
      await deps.requestPermission()
    } catch (error) {
      deps.logger.warn('asking for the notification permission failed', error)
    } finally {
      asking = false
    }
  }

  opened()
  void askPermissionOnce()
  const stops = [
    deps.onActiveChange((nowActive) => {
      active = nowActive
      if (nowActive) opened()
      else replanNow()
    }),
    deps.onSourceChange(() => {
      if (active) foldReplan()
      else replanNow()
    }),
    ...(deps.onInteraction === undefined ? [] : [deps.onInteraction(interacted)]),
    deps.onSessionChange(() => {
      if (active) void askPermissionOnce()
    }),
  ]
  return () => {
    for (const stop of stops) stop()
    cancelFold?.()
    void deps.replanner.dispose()
  }
}

export async function hasCompletedStudySession(database: Pick<SqlExecutor, 'getOptional'>): Promise<boolean> {
  return (await queryOptional(database, selectHasCompletedSession, []))?.has_completed === 1
}

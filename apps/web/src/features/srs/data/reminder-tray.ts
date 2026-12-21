import type { LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'

import type { ReminderDeviceState } from './reminder-device-state'
import type { ReminderReceipt } from './reminder-receipt-repository'
import { isReminderId, isReminderTap } from './reminder-scheduler'

export interface ReminderTrayDeps {
  notifications: Pick<LocalNotificationsApi, 'delivered' | 'removeDelivered'>
  deviceState: ReminderDeviceState
  ownerId: string
  queueReceipt: (receipt: ReminderReceipt) => Promise<void>
  now: () => Date
}

interface ShownReminder {
  id: number
  slotAt: number
  triggerDueAt: number
}

function epochMs(text: string | undefined): number | null {
  if (text === undefined || !/^\d+$/.test(text)) return null
  const value = Number(text)
  return Number.isSafeInteger(value) ? value : null
}

async function shownReminders(deps: ReminderTrayDeps): Promise<ShownReminder[]> {
  const shown: ShownReminder[] = []
  for (const notification of await deps.notifications.delivered()) {
    if (!isReminderId(notification.id) || !isReminderTap(notification.extra) || notification.extra.ownerId !== deps.ownerId) continue
    const slotAt = epochMs(notification.extra.slotAt)
    const triggerDueAt = epochMs(notification.extra.triggerDueAt)
    if (slotAt !== null && triggerDueAt !== null) shown.push({ id: notification.id, slotAt, triggerDueAt })
  }
  return shown.sort((a, b) => a.slotAt - b.slotAt)
}

export async function reconcileReminderTray(deps: ReminderTrayDeps): Promise<void> {
  const shown = await shownReminders(deps)
  const snapshot = deps.deviceState.read()
  const reported = new Set(snapshot.ownerId === deps.ownerId ? snapshot.deliveredReported : [])
  const now = deps.now().getTime()
  const newlyReported: number[] = []
  for (const reminder of shown) {
    if (reported.has(reminder.slotAt)) continue
    const slot = deps.deviceState.slot(deps.ownerId, reminder.slotAt)
    await deps.queueReceipt({
      kind: 'delivered',
      at: new Date(Math.min(reminder.slotAt, now)),
      ownerId: deps.ownerId,
      slotAt: reminder.slotAt,
      triggerDueAt: reminder.triggerDueAt,
      ...(slot === null ? {} : { total: slot.total, decks: slot.decks }),
    })
    newlyReported.push(reminder.slotAt)
  }
  if (newlyReported.length > 0) deps.deviceState.recordDeliveredReported(deps.ownerId, newlyReported)
  const older = shown.slice(0, -1).map((reminder) => reminder.id)
  if (older.length > 0) await deps.notifications.removeDelivered(older)
}

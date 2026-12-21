import type { LocalNotificationsApi, NotificationChannel, ScheduleOutcome } from '@/infrastructure/capacitor/local-notifications'

export const REMINDER_ID_FIRST = 7_100_000
export const REMINDER_ID_COUNT = 100
export const REMINDER_CHANNEL_ID = 'review-reminders'
export const REMINDER_TAP_KIND = 'srs-reminder'

export interface ReminderEntry {
  at: Date
  triggerDueAt: Date
  title: string
  body: string
}

export interface ReplaceResult {
  outcome: ScheduleOutcome
  scheduledAt: Date[]
}

export function isReminderId(id: number): boolean {
  return Number.isInteger(id) && id >= REMINDER_ID_FIRST && id < REMINDER_ID_FIRST + REMINDER_ID_COUNT
}

export function isReminderTap(extra: Readonly<Record<string, string>>): boolean {
  return extra.kind === REMINDER_TAP_KIND
}

async function cancelPending(api: LocalNotificationsApi): Promise<void> {
  const ids = (await api.pendingIds()).filter(isReminderId)
  await api.cancel(ids)
}

export async function cancelReminders(api: LocalNotificationsApi): Promise<void> {
  if (!api.available) return
  await cancelPending(api)
}

export async function replaceReminders(
  api: LocalNotificationsApi,
  entries: readonly ReminderEntry[],
  channel: Omit<NotificationChannel, 'id'>,
  ownerId: string,
): Promise<ReplaceResult> {
  if (!api.available) return { outcome: 'unavailable', scheduledAt: [] }
  if (entries.length > REMINDER_ID_COUNT) throw new RangeError(`A reminder plan holds at most ${REMINDER_ID_COUNT} entries, got ${entries.length}`)
  await cancelPending(api)
  if (entries.length === 0) return { outcome: 'scheduled', scheduledAt: [] }
  await api.ensureChannel({ id: REMINDER_CHANNEL_ID, ...channel })
  const outcome = await api.schedule(
    entries.map((entry, index) => ({
      id: REMINDER_ID_FIRST + index,
      at: entry.at,
      title: entry.title,
      body: entry.body,
      channelId: REMINDER_CHANNEL_ID,
      extra: { kind: REMINDER_TAP_KIND, ownerId, slotAt: String(entry.at.getTime()), triggerDueAt: String(entry.triggerDueAt.getTime()) },
    })),
  )
  return { outcome, scheduledAt: outcome === 'scheduled' ? entries.map((entry) => entry.at) : [] }
}

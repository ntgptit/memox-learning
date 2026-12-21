import { describe, expect, it } from 'vitest'

import { localNotifications, type LocalNotificationsApi, type NotificationPermission, type PlannedNotification } from '@/infrastructure/capacitor/local-notifications'

import { cancelReminders, isReminderTap, REMINDER_CHANNEL_ID, REMINDER_ID_FIRST, replaceReminders } from './reminder-scheduler'

function fakeNotifications(permission: NotificationPermission = 'granted', others: number[] = []) {
  const pending = new Map<number, PlannedNotification | null>(others.map((id) => [id, null]))
  const channels: string[] = []
  const api: LocalNotificationsApi = {
    available: true,
    permission: async () => permission,
    requestPermission: async () => permission,
    ensureChannel: async (channel) => void channels.push(channel.id),
    pendingIds: async () => [...pending.keys()],
    cancel: async (ids) => {
      for (const id of ids) pending.delete(id)
    },
    schedule: async (notifications) => {
      if (permission !== 'granted') return 'denied'
      for (const notification of notifications) pending.set(notification.id, notification)
      return 'scheduled'
    },
    onTap: () => () => undefined,
    delivered: async () => [],
    removeDelivered: async () => undefined,
  }
  return { api, pending, channels }
}

const CHANNEL = { name: 'Nhắc ôn', description: 'Khi có thẻ đến hạn' }
const entry = (iso: string, body = 'Tiếng Hàn: 3') => ({ at: new Date(iso), triggerDueAt: new Date(new Date(iso).getTime() - 60_000), title: 'Đến giờ ôn', body })
const OWNER = 'u1'

describe('replaceReminders', () => {
  it('schedules one notification per plan entry at its instant, on the reminder channel, with the owner, slot and trigger in the tap payload', async () => {
    const { api, pending, channels } = fakeNotifications()
    const plan = [entry('2026-11-14T03:00:00Z'), entry('2026-11-14T04:00:00Z'), entry('2026-11-15T01:00:00Z')]
    const result = await replaceReminders(api, plan, CHANNEL, OWNER)
    expect(result).toEqual({ outcome: 'scheduled', scheduledAt: plan.map((item) => item.at) })
    expect([...pending.values()]).toEqual(
      plan.map((item, index) => ({
        id: REMINDER_ID_FIRST + index,
        at: item.at,
        title: item.title,
        body: item.body,
        channelId: REMINDER_CHANNEL_ID,
        extra: { kind: 'srs-reminder', ownerId: OWNER, slotAt: String(item.at.getTime()), triggerDueAt: String(item.triggerDueAt.getTime()) },
      })),
    )
    expect(channels).toEqual([REMINDER_CHANNEL_ID])
    expect(isReminderTap(pending.get(REMINDER_ID_FIRST)?.extra ?? {})).toBe(true)
  })

  it('leaves only the second plan pending when replacing twice, and never touches other notifications', async () => {
    const { api, pending } = fakeNotifications('granted', [42, REMINDER_ID_FIRST - 1, REMINDER_ID_FIRST + 100])
    await replaceReminders(api, [entry('2026-11-14T03:00:00Z'), entry('2026-11-14T04:00:00Z')], CHANNEL, OWNER)
    await replaceReminders(api, [entry('2026-11-16T01:00:00Z', 'Tiếng Anh: 1')], CHANNEL, OWNER)
    expect([...pending.keys()].sort((a, b) => a - b)).toEqual([42, REMINDER_ID_FIRST - 1, REMINDER_ID_FIRST, REMINDER_ID_FIRST + 100])
    expect(pending.get(REMINDER_ID_FIRST)?.body).toBe('Tiếng Anh: 1')
  })

  it('an empty plan only cancels', async () => {
    const { api, pending, channels } = fakeNotifications()
    await replaceReminders(api, [entry('2026-11-14T03:00:00Z')], CHANNEL, OWNER)
    await expect(replaceReminders(api, [], CHANNEL, OWNER)).resolves.toEqual({ outcome: 'scheduled', scheduledAt: [] })
    expect(pending.size).toBe(0)
    expect(channels).toHaveLength(1)
  })

  it('reports a denied permission without throwing and records no instant', async () => {
    const { api, pending } = fakeNotifications('denied')
    await expect(replaceReminders(api, [entry('2026-11-14T03:00:00Z')], CHANNEL, OWNER)).resolves.toEqual({ outcome: 'denied', scheduledAt: [] })
    expect(pending.size).toBe(0)
  })

  it('refuses a plan larger than the reserved id range', async () => {
    const { api } = fakeNotifications()
    const plan = Array.from({ length: 101 }, (_, index) => entry(new Date(Date.UTC(2026, 10, 14, 0, index)).toISOString()))
    await expect(replaceReminders(api, plan, CHANNEL, OWNER)).rejects.toThrow(RangeError)
  })
})

describe('cancelReminders', () => {
  it('cancels the reminders only', async () => {
    const { api, pending } = fakeNotifications('granted', [42])
    await replaceReminders(api, [entry('2026-11-14T03:00:00Z')], CHANNEL, OWNER)
    await cancelReminders(api)
    expect([...pending.keys()]).toEqual([42])
  })
})

describe('on the web', () => {
  it('resolves every call without scheduling anything', async () => {
    expect(localNotifications.available).toBe(false)
    await expect(replaceReminders(localNotifications, [entry('2026-11-14T03:00:00Z')], CHANNEL, OWNER)).resolves.toEqual({ outcome: 'unavailable', scheduledAt: [] })
    await expect(cancelReminders(localNotifications)).resolves.toBeUndefined()
    expect(isReminderTap({ kind: 'other' })).toBe(false)
  })
})

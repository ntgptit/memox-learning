import { describe, expect, it, vi } from 'vitest'

import { createLocalNotifications, localNotifications, type PlannedNotification } from './local-notifications'

type Listener = (action: { actionId: string; notification: { id: number; title: string; body: string; extra?: unknown } }) => void

function fakePlugin(display: 'granted' | 'denied' | 'prompt' = 'granted') {
  let tap: Listener | null = null
  const remove = vi.fn(async () => undefined)
  const plugin = {
    checkPermissions: vi.fn(async () => ({ display, exact_alarm: 'denied' as const })),
    requestPermissions: vi.fn(async () => ({ display: 'granted' as const, exact_alarm: 'denied' as const })),
    createChannel: vi.fn(async () => undefined),
    getPending: vi.fn(async () => ({ notifications: [{ id: 7, title: 't', body: 'b' }, { id: 9, title: 't', body: 'b' }] })),
    cancel: vi.fn(async () => undefined),
    getDeliveredNotifications: vi.fn(async () => ({
      notifications: [
        { id: 7_100_001, title: 't', body: 'b', extra: { kind: 'srs-reminder', ownerId: 'u1', slotAt: 5 } },
        { id: 3, title: 't', body: 'b' },
      ],
    })),
    removeDeliveredNotificationsById: vi.fn(async () => undefined),
    schedule: vi.fn(async () => ({ notifications: [] })),
    addListener: vi.fn(async (_event: string, listener: Listener) => {
      tap = listener
      return { remove }
    }),
  }
  return { plugin, remove, tapWith: (extra: unknown) => tap?.({ actionId: 'tap', notification: { id: 1, title: 't', body: 'b', extra } }) }
}

const planned: PlannedNotification = {
  id: 1_000_001,
  at: new Date('2026-11-15T01:00:00Z'),
  title: 'Đến giờ ôn',
  body: 'Tiếng Hàn: 3',
  channelId: 'review-reminders',
  extra: { open: 'today' },
}

describe('local notifications on a phone (fake plugin)', () => {
  it('reads the notifications still in the tray with their string payload', async () => {
    const { plugin } = fakePlugin()
    const api = createLocalNotifications(plugin as never, 'android')
    await expect(api.delivered()).resolves.toEqual([
      { id: 7_100_001, extra: { kind: 'srs-reminder', ownerId: 'u1' } },
      { id: 3, extra: {} },
    ])
  })

  it('removes delivered notifications from the tray by id, and skips an empty list', async () => {
    const { plugin } = fakePlugin()
    const api = createLocalNotifications(plugin as never, 'ios')
    await api.removeDelivered([])
    expect(plugin.removeDeliveredNotificationsById).not.toHaveBeenCalled()
    await api.removeDelivered([7_100_001])
    expect(plugin.removeDeliveredNotificationsById).toHaveBeenCalledExactlyOnceWith({ ids: [7_100_001] })
  })

  it('schedules inexact, Doze-allowed notifications, so no exact-alarm permission is needed or asked', async () => {
    const { plugin } = fakePlugin()
    const api = createLocalNotifications(plugin as never, 'android')
    await expect(api.schedule([planned])).resolves.toBe('scheduled')
    expect(plugin.schedule).toHaveBeenCalledWith({
      notifications: [
        {
          id: 1_000_001,
          title: 'Đến giờ ôn',
          body: 'Tiếng Hàn: 3',
          largeBody: 'Tiếng Hàn: 3',
          channelId: 'review-reminders',
          autoCancel: true,
          extra: { open: 'today' },
          schedule: { at: planned.at, allowWhileIdle: true },
          isExactNotification: false,
        },
      ],
    })
  })

  it('schedules nothing without the notification permission', async () => {
    const { plugin } = fakePlugin('denied')
    const api = createLocalNotifications(plugin as never, 'ios')
    await expect(api.schedule([planned])).resolves.toBe('denied')
    expect(plugin.schedule).not.toHaveBeenCalled()
    await expect(api.permission()).resolves.toBe('denied')
    await expect(api.requestPermission()).resolves.toBe('granted')
  })

  it('reads a permission not asked yet as prompt', async () => {
    await expect(createLocalNotifications(fakePlugin('prompt').plugin as never, 'android').permission()).resolves.toBe('prompt')
  })

  it('lists and cancels pending notifications by id, and skips an empty cancel', async () => {
    const { plugin } = fakePlugin()
    const api = createLocalNotifications(plugin as never, 'android')
    await expect(api.pendingIds()).resolves.toEqual([7, 9])
    await api.cancel([7, 9])
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }, { id: 9 }] })
    await api.cancel([])
    expect(plugin.cancel).toHaveBeenCalledTimes(1)
  })

  it('creates the channel on Android only', async () => {
    const channel = { id: 'review-reminders', name: 'Nhắc ôn', description: 'Khi có thẻ đến hạn' }
    const android = fakePlugin()
    await createLocalNotifications(android.plugin as never, 'android').ensureChannel(channel)
    expect(android.plugin.createChannel).toHaveBeenCalledWith({ ...channel, importance: 3, visibility: 1 })
    const ios = fakePlugin()
    await createLocalNotifications(ios.plugin as never, 'ios').ensureChannel(channel)
    expect(ios.plugin.createChannel).not.toHaveBeenCalled()
  })

  it('passes the string extras of a tap and stops listening when unsubscribed', async () => {
    const { plugin, remove, tapWith } = fakePlugin()
    const listener = vi.fn()
    const stop = createLocalNotifications(plugin as never, 'android').onTap(listener)
    await Promise.resolve()
    tapWith({ open: 'today', count: 3 })
    tapWith(null)
    expect(listener.mock.calls).toEqual([[{ open: 'today' }], [{}]])
    stop()
    await vi.waitFor(() => expect(remove).toHaveBeenCalled())
  })
})

describe('local notifications in the browser', () => {
  it('reports unavailable and schedules nothing, without an error', async () => {
    expect(localNotifications.available).toBe(false)
    await expect(localNotifications.permission()).resolves.toBe('unavailable')
    await expect(localNotifications.schedule([planned])).resolves.toBe('unavailable')
    await expect(localNotifications.pendingIds()).resolves.toEqual([])
    expect(() => localNotifications.onTap(() => undefined)()).not.toThrow()
    const { plugin } = fakePlugin()
    await createLocalNotifications(plugin as never, 'web').schedule([planned])
    expect(plugin.schedule).not.toHaveBeenCalled()
  })
})

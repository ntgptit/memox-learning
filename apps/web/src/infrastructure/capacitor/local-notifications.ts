import { LocalNotifications, type LocalNotificationsPlugin } from '@capacitor/local-notifications'

import type { Unsubscribe } from './app-lifecycle'
import { appPlatform, type AppPlatform } from './platform'

export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unavailable'

export interface NotificationChannel {
  id: string
  name: string
  description: string
}

export interface PlannedNotification {
  id: number
  at: Date
  title: string
  body: string
  channelId: string
  extra: Readonly<Record<string, string>>
}

export type ScheduleOutcome = 'scheduled' | 'denied' | 'unavailable'

type Plugin = Pick<
  LocalNotificationsPlugin,
  | 'checkPermissions'
  | 'requestPermissions'
  | 'createChannel'
  | 'getPending'
  | 'cancel'
  | 'schedule'
  | 'addListener'
  | 'getDeliveredNotifications'
  | 'removeDeliveredNotificationsById'
>

export interface DeliveredNotification {
  id: number
  extra: Readonly<Record<string, string>>
}

export interface LocalNotificationsApi {
  readonly available: boolean
  permission(): Promise<NotificationPermission>
  requestPermission(): Promise<NotificationPermission>
  ensureChannel(channel: NotificationChannel): Promise<void>
  pendingIds(): Promise<number[]>
  cancel(ids: readonly number[]): Promise<void>
  schedule(notifications: readonly PlannedNotification[]): Promise<ScheduleOutcome>
  onTap(listener: (extra: Readonly<Record<string, string>>) => void): Unsubscribe
  delivered(): Promise<DeliveredNotification[]>
  removeDelivered(ids: readonly number[]): Promise<void>
}

function permissionFrom(state: string): NotificationPermission {
  if (state === 'granted') return 'granted'
  if (state === 'denied') return 'denied'
  return 'prompt'
}

function stringRecord(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

const WEB: LocalNotificationsApi = {
  available: false,
  permission: () => Promise.resolve('unavailable'),
  requestPermission: () => Promise.resolve('unavailable'),
  ensureChannel: () => Promise.resolve(),
  pendingIds: () => Promise.resolve([]),
  cancel: () => Promise.resolve(),
  schedule: () => Promise.resolve('unavailable'),
  onTap: () => () => undefined,
  delivered: () => Promise.resolve([]),
  removeDelivered: () => Promise.resolve(),
}

export function createLocalNotifications(plugin: Plugin | null, platform: AppPlatform): LocalNotificationsApi {
  if (plugin === null || platform === 'web') return WEB
  const permission = async () => permissionFrom((await plugin.checkPermissions()).display)
  return {
    available: true,
    permission,
    requestPermission: async () => permissionFrom((await plugin.requestPermissions()).display),
    ensureChannel: async ({ id, name, description }) => {
      if (platform !== 'android') return
      await plugin.createChannel({ id, name, description, importance: 3, visibility: 1 })
    },
    pendingIds: async () => (await plugin.getPending()).notifications.map((notification) => notification.id),
    cancel: async (ids) => {
      if (ids.length === 0) return
      await plugin.cancel({ notifications: ids.map((id) => ({ id })) })
    },
    schedule: async (notifications) => {
      if (notifications.length === 0) return 'scheduled'
      if ((await permission()) !== 'granted') return 'denied'
      await plugin.schedule({
        notifications: notifications.map((notification) => ({
          id: notification.id,
          title: notification.title,
          body: notification.body,
          largeBody: notification.body,
          channelId: notification.channelId,
          autoCancel: true,
          extra: { ...notification.extra },
          schedule: { at: notification.at, allowWhileIdle: true },
          isExactNotification: false,
        })),
      })
      return 'scheduled'
    },
    delivered: async () => (await plugin.getDeliveredNotifications()).notifications.map((notification) => ({ id: notification.id, extra: stringRecord(notification.extra) })),
    removeDelivered: async (ids) => {
      if (ids.length === 0) return
      await plugin.removeDeliveredNotificationsById({ ids: [...ids] })
    },
    onTap: (listener) => {
      const handle = plugin.addListener('localNotificationActionPerformed', (action) => listener(stringRecord(action.notification.extra)))
      return () => {
        void handle.then((registered) => registered.remove())
      }
    },
  }
}

export const localNotifications: LocalNotificationsApi = createLocalNotifications(appPlatform === 'web' ? null : LocalNotifications, appPlatform)

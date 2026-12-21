import { PushNotifications, type PushNotificationsPlugin } from '@capacitor/push-notifications'

import type { Unsubscribe } from './app-lifecycle'
import { appPlatform, type AppPlatform } from './platform'

export type PushPermission = 'granted' | 'denied' | 'prompt' | 'unavailable'

type Plugin = Pick<PushNotificationsPlugin, 'checkPermissions' | 'requestPermissions' | 'register' | 'unregister' | 'addListener'>

export interface NativePushApi {
  readonly available: boolean
  permission(): Promise<PushPermission>
  requestPermission(): Promise<PushPermission>
  register(): Promise<string>
  unregister(): Promise<void>
  onTap(listener: (url: string) => void): Unsubscribe
}

function permissionFrom(state: string): PushPermission {
  if (state === 'granted') return 'granted'
  if (state === 'denied') return 'denied'
  return 'prompt'
}

const UNAVAILABLE: NativePushApi = {
  available: false,
  permission: () => Promise.resolve('unavailable'),
  requestPermission: () => Promise.resolve('unavailable'),
  register: () => Promise.reject(new Error('push is not available on the web through Capacitor')),
  unregister: () => Promise.resolve(),
  onTap: () => () => undefined,
}

export const NATIVE_TOKEN_TIMEOUT_MS = 10_000

export interface NativePushOptions {
  tokenTimeoutMs?: number
}

export function createNativePush(plugin: Plugin | null, platform: AppPlatform, options: NativePushOptions = {}): NativePushApi {
  if (plugin === null || platform !== 'android') return UNAVAILABLE
  const tokenTimeoutMs = options.tokenTimeoutMs ?? NATIVE_TOKEN_TIMEOUT_MS
  return {
    available: true,
    permission: async () => permissionFrom((await plugin.checkPermissions()).receive),
    requestPermission: async () => permissionFrom((await plugin.requestPermissions()).receive),
    register: () =>
      new Promise<string>((resolve, reject) => {
        let settled = false
        const finish = (outcome: () => void) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          handles.forEach((handle) => void handle.then((registered) => registered.remove()))
          outcome()
        }
        const timer = setTimeout(() => finish(() => reject(new Error('push registration timed out'))), tokenTimeoutMs)
        const handles = [
          plugin.addListener('registration', (token) => finish(() => resolve(token.value))),
          plugin.addListener('registrationError', (failure) => finish(() => reject(new Error(failure.error)))),
        ]
        Promise.all(handles)
          .then(() => plugin.register())
          .catch((error: unknown) => finish(() => reject(error instanceof Error ? error : new Error('push registration failed'))))
      }),
    unregister: () => plugin.unregister(),
    onTap: (listener) => {
      const handle = plugin.addListener('pushNotificationActionPerformed', (action) => {
        const url: unknown = action.notification.data?.url
        if (typeof url === 'string') listener(url)
      })
      return () => {
        void handle.then((registered) => registered.remove())
      }
    },
  }
}

export const nativePush: NativePushApi = createNativePush(appPlatform === 'web' ? null : PushNotifications, appPlatform)

import type { PushPermission } from '../capacitor/push-notifications'

export interface WebPushSubscription {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface WebPushApi {
  readonly available: boolean
  permission(): Promise<PushPermission>
  requestPermission(): Promise<PushPermission>
  subscribe(): Promise<WebPushSubscription>
  unsubscribe(): Promise<string | null>
}

export interface WebPushEnvironment {
  vapidPublicKey: string | undefined
  notification: Pick<typeof Notification, 'permission' | 'requestPermission'> | undefined
  serviceWorker: Pick<ServiceWorkerContainer, 'ready'> | undefined
  hasPushManager: boolean
}

export function urlBase64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
}

function toBase64Url(buffer: ArrayBuffer | null): string {
  if (buffer === null) return ''
  return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function permissionFrom(state: NotificationPermission): PushPermission {
  return state === 'default' ? 'prompt' : state
}

export const SERVICE_WORKER_READY_TIMEOUT_MS = 10_000

export interface WebPushOptions {
  readyTimeoutMs?: number
}

function readyWithin(serviceWorker: Pick<ServiceWorkerContainer, 'ready'>, ms: number): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('no service worker became ready')), ms)
  })
  return Promise.race([serviceWorker.ready, timeout]).finally(() => clearTimeout(timer))
}

export function createWebPush(environment: WebPushEnvironment, options: WebPushOptions = {}): WebPushApi {
  const { vapidPublicKey, notification, serviceWorker, hasPushManager } = environment
  const readyTimeoutMs = options.readyTimeoutMs ?? SERVICE_WORKER_READY_TIMEOUT_MS
  if (vapidPublicKey === undefined || vapidPublicKey === '' || notification === undefined || serviceWorker === undefined || !hasPushManager) {
    return {
      available: false,
      permission: () => Promise.resolve('unavailable'),
      requestPermission: () => Promise.resolve('unavailable'),
      subscribe: () => Promise.reject(new Error('web push is not available here')),
      unsubscribe: () => Promise.resolve(null),
    }
  }
  return {
    available: true,
    permission: () => Promise.resolve(permissionFrom(notification.permission)),
    requestPermission: async () => permissionFrom(await notification.requestPermission()),
    subscribe: async () => {
      const registration = await readyWithin(serviceWorker, readyTimeoutMs)
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(vapidPublicKey) })
      const keys = { p256dh: toBase64Url(subscription.getKey('p256dh')), auth: toBase64Url(subscription.getKey('auth')) }
      return { endpoint: subscription.endpoint, keys }
    },
    unsubscribe: async () => {
      const subscription = await (await readyWithin(serviceWorker, readyTimeoutMs)).pushManager.getSubscription()
      if (subscription === null) return null
      await subscription.unsubscribe()
      return subscription.endpoint
    },
  }
}

export const webPush: WebPushApi = createWebPush({
  vapidPublicKey: import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined,
  notification: typeof Notification === 'undefined' ? undefined : Notification,
  serviceWorker: typeof navigator === 'undefined' || !('serviceWorker' in navigator) ? undefined : navigator.serviceWorker,
  hasPushManager: typeof PushManager !== 'undefined',
})

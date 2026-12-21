import { describe, expect, it, vi } from 'vitest'

import type { NativePushApi, PushPermission } from '../capacitor/push-notifications'

import { createPushRegistration, disablePushWithin, type PushRegistration } from './push-registration'
import { createWebPush, urlBase64ToBytes, type WebPushApi } from './web-push'

function nativeApi(permission: PushPermission, overrides: Partial<NativePushApi> = {}): NativePushApi {
  return {
    available: true,
    permission: vi.fn(async () => permission),
    requestPermission: vi.fn(async () => 'granted' as const),
    register: vi.fn(async () => 'fcm-token-for-this-phone'),
    unregister: vi.fn(async () => undefined),
    onTap: () => () => undefined,
    ...overrides,
  }
}

const NO_NATIVE: NativePushApi = { ...nativeApi('prompt'), available: false }
const NO_WEB: WebPushApi = createWebPush({ vapidPublicKey: undefined, notification: undefined, serviceWorker: undefined, hasPushManager: false })

describe('push registration on the Android app', () => {
  it('asks permission, then registers the FCM token with the server', async () => {
    const rpc = vi.fn(async () => undefined)
    const native = nativeApi('prompt')
    expect(await createPushRegistration({ native, web: NO_WEB, rpc }).enable()).toBe('on')
    expect(native.requestPermission).toHaveBeenCalledOnce()
    expect(rpc).toHaveBeenCalledExactlyOnceWith('fc_notifications_register_push_device', { p_kind: 'android_fcm', p_token: 'fcm-token-for-this-phone', p_keys: null })
  })

  it('does not ask again when permission is already granted, and registers nothing when it is denied', async () => {
    const rpc = vi.fn(async () => undefined)
    const granted = nativeApi('granted')
    await createPushRegistration({ native: granted, web: NO_WEB, rpc }).enable()
    expect(granted.requestPermission).not.toHaveBeenCalled()

    rpc.mockClear()
    const denied = nativeApi('denied')
    expect(await createPushRegistration({ native: denied, web: NO_WEB, rpc }).enable()).toBe('denied')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('says denied when the learner refuses the prompt', async () => {
    const rpc = vi.fn(async () => undefined)
    const native = nativeApi('prompt', { requestPermission: vi.fn(async () => 'denied' as const) })
    expect(await createPushRegistration({ native, web: NO_WEB, rpc }).enable()).toBe('denied')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('forgets this phone on the server, then at FCM, when turned off', async () => {
    const rpc = vi.fn(async () => undefined)
    const native = nativeApi('granted')
    await createPushRegistration({ native, web: NO_WEB, rpc }).disable()
    expect(rpc).toHaveBeenCalledExactlyOnceWith('fc_notifications_unregister_push_device', { p_kind: 'android_fcm', p_token: 'fcm-token-for-this-phone' })
    expect(native.unregister).toHaveBeenCalledOnce()
  })

  it('unregisters the token on this phone even when the server call fails', async () => {
    const rpc = vi.fn(async () => {
      throw new Error('offline')
    })
    const native = nativeApi('granted')
    await expect(createPushRegistration({ native, web: NO_WEB, rpc }).disable()).rejects.toThrow('offline')
    expect(native.unregister).toHaveBeenCalledOnce()
  })
})

describe('push registration in the browser', () => {
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/endpoint', getKey: (name: string) => new Uint8Array(name === 'p256dh' ? [251, 255, 1] : [2, 3]).buffer, unsubscribe: vi.fn(async () => true) }
  const registration = { pushManager: { subscribe: vi.fn(async () => subscription), getSubscription: vi.fn(async () => subscription) } }
  const web = createWebPush({
    vapidPublicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
    notification: { permission: 'default', requestPermission: vi.fn(async () => 'granted' as const) },
    serviceWorker: { ready: Promise.resolve(registration as unknown as ServiceWorkerRegistration) },
    hasPushManager: true,
  })

  it('subscribes with the VAPID key and sends the endpoint and keys', async () => {
    const rpc = vi.fn(async () => undefined)
    expect(await createPushRegistration({ native: NO_NATIVE, web, rpc }).enable()).toBe('on')
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    expect(rpc).toHaveBeenCalledExactlyOnceWith('fc_notifications_register_push_device', { p_kind: 'web_push', p_token: 'https://fcm.googleapis.com/fcm/send/endpoint', p_keys: { p256dh: '-_8B', auth: 'AgM' } })
  })

  it('drops the subscription and the server row when turned off', async () => {
    const rpc = vi.fn(async () => undefined)
    await createPushRegistration({ native: NO_NATIVE, web, rpc }).disable()
    expect(subscription.unsubscribe).toHaveBeenCalledOnce()
    expect(rpc).toHaveBeenCalledExactlyOnceWith('fc_notifications_unregister_push_device', { p_kind: 'web_push', p_token: 'https://fcm.googleapis.com/fcm/send/endpoint' })
  })

  it('is unavailable without a VAPID key, a service worker or a push manager', async () => {
    const rpc = vi.fn(async () => undefined)
    const off = createPushRegistration({ native: NO_NATIVE, web: NO_WEB, rpc })
    expect(await off.state()).toBe('unavailable')
    expect(await off.enable()).toBe('unavailable')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('fails instead of waiting forever when no service worker becomes ready', async () => {
    const stuck = createWebPush(
      {
        vapidPublicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
        notification: { permission: 'granted', requestPermission: vi.fn(async () => 'granted' as const) },
        serviceWorker: { ready: new Promise<ServiceWorkerRegistration>(() => undefined) },
        hasPushManager: true,
      },
      { readyTimeoutMs: 20 },
    )
    await expect(stuck.subscribe()).rejects.toThrow()
    await expect(stuck.unsubscribe()).rejects.toThrow()
  })

  it('decodes a base64url key', () => {
    expect([...urlBase64ToBytes('-_8B')]).toEqual([251, 255, 1])
  })
})

describe('removing this device from push on sign-out', () => {
  const registration = (disable: () => Promise<void>): PushRegistration => ({ state: vi.fn(), enable: vi.fn(), disable: vi.fn(disable) })

  it('waits at most the given time and never fails the sign-out', async () => {
    vi.useFakeTimers()
    try {
      const warn = vi.fn()
      const done = disablePushWithin(registration(() => new Promise<void>(() => undefined)), 3_000, { warn })
      await vi.advanceTimersByTimeAsync(3_000)
      await expect(done).resolves.toBeUndefined()
      expect(warn).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('swallows a failure and logs it', async () => {
    const warn = vi.fn()
    await expect(disablePushWithin(registration(async () => Promise.reject(new Error('offline'))), 3_000, { warn })).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledOnce()
  })
})

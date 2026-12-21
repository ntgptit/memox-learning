import { describe, expect, it, vi } from 'vitest'

import { createNativePush } from './push-notifications'

type Event = 'registration' | 'registrationError' | 'pushNotificationActionPerformed'
type Handler = (value: { value?: string; error?: string }) => void

function fakePlugin(answer: { token?: string; error?: string } | null) {
  const calls: string[] = []
  const handlers = new Map<Event, Handler>()
  const removed: Event[] = []
  const plugin = {
    checkPermissions: vi.fn(async () => ({ receive: 'granted' as const })),
    requestPermissions: vi.fn(async () => ({ receive: 'granted' as const })),
    unregister: vi.fn(async () => undefined),
    addListener: vi.fn(async (event: Event, handler: Handler) => {
      calls.push(`addListener:${event}`)
      handlers.set(event, handler)
      return { remove: async () => void removed.push(event) }
    }),
    register: vi.fn(async () => {
      calls.push('register')
      if (answer?.token !== undefined) handlers.get('registration')?.({ value: answer.token })
      if (answer?.error !== undefined) handlers.get('registrationError')?.({ error: answer.error })
    }),
  }
  return { plugin, calls, removed }
}

describe('native push', () => {
  it('is unavailable on ios until APNs is supported', () => {
    expect(createNativePush(fakePlugin(null).plugin as never, 'ios').available).toBe(false)
  })

  it('is available on android', () => {
    expect(createNativePush(fakePlugin(null).plugin as never, 'android').available).toBe(true)
  })

  it('registers listeners before calling the plugin and returns the token', async () => {
    const fake = fakePlugin({ token: 'fcm-token' })
    await expect(createNativePush(fake.plugin as never, 'android').register()).resolves.toBe('fcm-token')
    expect(fake.calls).toEqual(['addListener:registration', 'addListener:registrationError', 'register'])
  })

  it('rejects register when the plugin never answers and removes its listeners', async () => {
    const fake = fakePlugin(null)
    await expect(createNativePush(fake.plugin as never, 'android', { tokenTimeoutMs: 20 }).register()).rejects.toThrow()
    await vi.waitFor(() => expect(fake.removed.sort()).toEqual(['registration', 'registrationError']))
  })
})

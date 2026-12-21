import { describe, expect, it } from 'vitest'

import { createNotificationIntentBuffer, NOTIFICATION_INTENT_MAX_ATTEMPTS, NOTIFICATION_INTENT_TTL_MS, type NotificationIntentInput } from './notification-intent-buffer'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

const REMINDER: NotificationIntentInput = { kind: 'reminder', destination: '/study', ownerId: 'u1', triggerDueAt: 1_000, slotAt: 2_000 }

describe('notification intent buffer', () => {
  it('hands a pushed intent to exactly one claim, then nothing until it is released', () => {
    let now = 10_000
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => now })
    buffer.push(REMINDER)
    const claimed = buffer.claim()
    expect(claimed).toMatchObject({ ...REMINDER, receivedAt: 10_000 })
    expect(buffer.claim()).toBeNull()
    now += 1
    buffer.release(claimed?.id ?? '')
    expect(buffer.claim()?.id).toBe(claimed?.id)
  })

  it('drops an intent after its third failed attempt', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    buffer.push(REMINDER)
    for (let attempt = 1; attempt <= NOTIFICATION_INTENT_MAX_ATTEMPTS; attempt += 1) {
      const claimed = buffer.claim()
      expect(claimed, `attempt ${attempt}`).not.toBeNull()
      buffer.release(claimed?.id ?? '')
    }
    expect(buffer.claim()).toBeNull()
  })

  it('forgets a completed intent, also for a new runtime reading the same session storage', () => {
    const storage = memoryStorage()
    const buffer = createNotificationIntentBuffer({ storage, now: () => 0 })
    buffer.push(REMINDER)
    buffer.complete(buffer.claim()?.id ?? '')
    expect(createNotificationIntentBuffer({ storage, now: () => 0 }).claim()).toBeNull()
  })

  it('restores a pending or processing intent as pending after a reload (cold start, OAuth redirect)', () => {
    const storage = memoryStorage()
    const first = createNotificationIntentBuffer({ storage, now: () => 0 })
    first.push(REMINDER)
    first.claim()
    const reloaded = createNotificationIntentBuffer({ storage, now: () => 60_000 })
    expect(reloaded.claim()).toMatchObject(REMINDER)
  })

  it('expires an intent ten minutes after it arrived, without extending it on reload', () => {
    const storage = memoryStorage()
    createNotificationIntentBuffer({ storage, now: () => 0 }).push(REMINDER)
    expect(createNotificationIntentBuffer({ storage, now: () => NOTIFICATION_INTENT_TTL_MS - 1 }).claim()).not.toBeNull()
    const storage2 = memoryStorage()
    createNotificationIntentBuffer({ storage: storage2, now: () => 0 }).push(REMINDER)
    expect(createNotificationIntentBuffer({ storage: storage2, now: () => NOTIFICATION_INTENT_TTL_MS }).claim()).toBeNull()
    expect(NOTIFICATION_INTENT_TTL_MS).toBe(600_000)
  })

  it('refuses a destination outside the allowed list', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    expect(buffer.push({ kind: 'push', destination: '/admin' as '/study' })).toBe(false)
    expect(buffer.push({ kind: 'push', destination: '/help/chat' })).toBe(true)
    expect(buffer.claim()?.destination).toBe('/help/chat')
    expect(buffer.claim()).toBeNull()
  })

  it('keeps one intent when the same tap arrives twice (launch event and listener, StrictMode)', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    buffer.push({ kind: 'reminder', destination: '/study', notificationId: 'n1' })
    buffer.push({ kind: 'reminder', destination: '/study', notificationId: 'n1' })
    buffer.push(REMINDER)
    buffer.push(REMINDER)
    expect(buffer.claim()).not.toBeNull()
    expect(buffer.claim()).not.toBeNull()
    expect(buffer.claim()).toBeNull()
  })

  it('works in memory when session storage is missing or broken', () => {
    const broken = { getItem: () => '{not json', setItem: () => { throw new Error('quota') }, removeItem: () => undefined }
    const buffer = createNotificationIntentBuffer({ storage: broken, now: () => 0 })
    buffer.push(REMINDER)
    expect(buffer.claim()).toMatchObject(REMINDER)
    const none = createNotificationIntentBuffer({ storage: null, now: () => 0 })
    none.push(REMINDER)
    expect(none.claim()).toMatchObject(REMINDER)
  })

  it('ignores stored entries that are not intents', () => {
    const storage = memoryStorage()
    storage.setItem('memox.notification-intents', JSON.stringify([{ id: 'x', kind: 'reminder', destination: 'https://evil.test', receivedAt: 0 }, 7, null]))
    expect(createNotificationIntentBuffer({ storage, now: () => 0 }).claim()).toBeNull()
  })

  it('hands an intent back without spending an attempt and wakes the listeners (runner stopped mid-way)', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    buffer.push(REMINDER)
    let calls = 0
    buffer.subscribe(() => (calls += 1))
    for (let round = 0; round < NOTIFICATION_INTENT_MAX_ATTEMPTS + 1; round += 1) buffer.handOver(buffer.claim()?.id ?? '')
    expect(calls).toBe(NOTIFICATION_INTENT_MAX_ATTEMPTS + 1)
    expect(buffer.claim()).not.toBeNull()
  })

  it('does not wake the listeners when an intent is released after a failure, so the retry waits for its delay', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    buffer.push(REMINDER)
    let calls = 0
    buffer.subscribe(() => (calls += 1))
    buffer.release(buffer.claim()?.id ?? '')
    expect(calls).toBe(0)
  })

  it('says whether an intent is still held, until it expires or is completed', () => {
    let now = 0
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => now })
    buffer.push(REMINDER)
    const id = buffer.claim()?.id ?? ''
    expect(buffer.has(id)).toBe(true)
    buffer.release(id)
    now = NOTIFICATION_INTENT_TTL_MS + 1
    expect(buffer.has(id)).toBe(false)
  })

  it('tells listeners when an intent arrives', () => {
    const buffer = createNotificationIntentBuffer({ storage: memoryStorage(), now: () => 0 })
    let calls = 0
    const stop = buffer.subscribe(() => (calls += 1))
    buffer.push(REMINDER)
    stop()
    buffer.push({ kind: 'push', destination: '/help/chat' })
    expect(calls).toBe(1)
  })
})

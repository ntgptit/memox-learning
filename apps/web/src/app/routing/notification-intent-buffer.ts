export const NOTIFICATION_INTENT_DESTINATIONS = ['/study', '/help/chat', '/admin/support'] as const

export type NotificationIntentDestination = (typeof NOTIFICATION_INTENT_DESTINATIONS)[number]

export const NOTIFICATION_INTENT_TTL_MS = 10 * 60_000

export const NOTIFICATION_INTENT_MAX_ATTEMPTS = 3

const STORAGE_KEY = 'memox.notification-intents'

export interface NotificationIntentInput {
  kind: 'reminder' | 'push'
  destination: NotificationIntentDestination
  ownerId?: string
  notificationId?: string
  triggerDueAt?: number
  slotAt?: number
}

export interface NotificationIntent extends NotificationIntentInput {
  id: string
  receivedAt: number
}

export interface IntentStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface NotificationIntentBuffer {
  push(input: NotificationIntentInput): boolean
  claim(): NotificationIntent | null
  complete(id: string): void
  release(id: string): void
  handOver(id: string): void
  has(id: string): boolean
  subscribe(listener: () => void): () => void
}

interface Entry {
  intent: NotificationIntent
  processing: boolean
  attempts: number
}

export function isNotificationIntentDestination(value: unknown): value is NotificationIntentDestination {
  return typeof value === 'string' && (NOTIFICATION_INTENT_DESTINATIONS as readonly string[]).includes(value)
}

const optionalString = (value: unknown): boolean => value === undefined || (typeof value === 'string' && value !== '')
const optionalNumber = (value: unknown): boolean => value === undefined || (typeof value === 'number' && Number.isFinite(value))

function isIntent(value: unknown): value is NotificationIntent {
  if (typeof value !== 'object' || value === null) return false
  const intent = value as Record<string, unknown>
  return (
    typeof intent.id === 'string' &&
    (intent.kind === 'reminder' || intent.kind === 'push') &&
    isNotificationIntentDestination(intent.destination) &&
    typeof intent.receivedAt === 'number' &&
    optionalString(intent.ownerId) &&
    optionalString(intent.notificationId) &&
    optionalNumber(intent.triggerDueAt) &&
    optionalNumber(intent.slotAt)
  )
}

function sameTap(a: NotificationIntentInput, b: NotificationIntentInput): boolean {
  return a.kind === b.kind && a.destination === b.destination && a.ownerId === b.ownerId && a.notificationId === b.notificationId && a.triggerDueAt === b.triggerDueAt && a.slotAt === b.slotAt
}

function readStored(storage: IntentStorage | null): NotificationIntent[] {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter(isIntent) : []
  } catch {
    return []
  }
}

let sequence = 0

function nextId(now: number): string {
  sequence += 1
  return `${now.toString(36)}-${sequence.toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function createNotificationIntentBuffer({ storage, now }: { storage: IntentStorage | null; now: () => number }): NotificationIntentBuffer {
  const entries: Entry[] = readStored(storage).map((intent) => ({ intent, processing: false, attempts: 0 }))
  const listeners = new Set<() => void>()

  const persist = () => {
    try {
      if (entries.length === 0) storage?.removeItem(STORAGE_KEY)
      else storage?.setItem(STORAGE_KEY, JSON.stringify(entries.map((entry) => entry.intent)))
    } catch {
      return
    }
  }

  const remove = (id: string) => {
    const index = entries.findIndex((entry) => entry.intent.id === id)
    if (index >= 0) entries.splice(index, 1)
    persist()
  }

  const dropExpired = () => {
    const cutoff = now() - NOTIFICATION_INTENT_TTL_MS
    const expired = entries.filter((entry) => !entry.processing && entry.intent.receivedAt <= cutoff)
    for (const entry of expired) remove(entry.intent.id)
  }

  return {
    push(input) {
      if (!isNotificationIntentDestination(input.destination)) return false
      dropExpired()
      if (entries.some((entry) => sameTap(entry.intent, input))) return true
      const receivedAt = now()
      entries.push({ intent: { ...input, id: nextId(receivedAt), receivedAt }, processing: false, attempts: 0 })
      persist()
      for (const listener of listeners) listener()
      return true
    },
    claim() {
      dropExpired()
      const entry = entries.find((candidate) => !candidate.processing)
      if (entry === undefined) return null
      entry.processing = true
      entry.attempts += 1
      return entry.intent
    },
    complete(id) {
      remove(id)
    },
    release(id) {
      const entry = entries.find((candidate) => candidate.intent.id === id)
      if (entry === undefined) return
      if (entry.attempts >= NOTIFICATION_INTENT_MAX_ATTEMPTS) remove(id)
      else entry.processing = false
    },
    handOver(id) {
      const entry = entries.find((candidate) => candidate.intent.id === id)
      if (entry === undefined) return
      entry.processing = false
      entry.attempts = Math.max(0, entry.attempts - 1)
      for (const listener of listeners) listener()
    },
    has(id) {
      dropExpired()
      return entries.some((entry) => entry.intent.id === id)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

function sessionStorageOrNull(): IntentStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

export const notificationIntents: NotificationIntentBuffer = createNotificationIntentBuffer({ storage: sessionStorageOrNull(), now: () => Date.now() })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isReminderNotificationId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

export function intentFromAppPath(path: unknown): NotificationIntentInput | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null
  const url = new URL(path, 'https://app.invalid')
  if (!isNotificationIntentDestination(url.pathname)) return null
  const reminder = url.searchParams.get('reminder')
  if (reminder === null) return { kind: 'push', destination: url.pathname }
  return url.pathname === '/study' && isReminderNotificationId(reminder) ? { kind: 'reminder', destination: '/study', notificationId: reminder } : null
}

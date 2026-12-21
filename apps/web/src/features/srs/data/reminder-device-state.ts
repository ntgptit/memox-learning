import type { ReminderDeckLine } from '../domain/reminder-plan'

export interface ReminderSlot {
  slotAt: number
  triggerDueAt: number
  total: number
  decks: ReminderDeckLine[]
}

export interface ReminderDeviceSnapshot {
  lastVisitAt: Date | null
  ownerId: string | null
  slots: readonly ReminderSlot[]
  deliveredReported: readonly number[]
  permissionAsked: boolean
}

export type StateStorage = Pick<Storage, 'getItem' | 'setItem'>

export interface ReminderDeviceState {
  read(): ReminderDeviceSnapshot
  lastNotifiedAt(now: Date, ownerId: string): Date | null
  slot(ownerId: string, slotAt: number): ReminderSlot | null
  recordVisit(at: Date): void
  recordScheduled(slots: readonly ReminderSlot[], now: Date, ownerId: string): void
  recordDeliveredReported(ownerId: string, slotAts: readonly number[]): void
  recordPermissionAsked(): void
  subscribe(listener: () => void): () => void
}

export const REMINDER_DEVICE_STATE_KEY = 'studybloom.reminder-device-state'

export const REMINDER_KEPT_SHOWN_SLOTS = 10

const EMPTY: ReminderDeviceSnapshot = { lastVisitAt: null, ownerId: null, slots: [], deliveredReported: [], permissionAsked: false }

function instant(value: unknown): Date | null {
  if (typeof value !== 'string') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const isInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)

function deckLine(value: unknown): ReminderDeckLine | null {
  if (typeof value !== 'object' || value === null) return null
  const { id, name, count } = value as Record<string, unknown>
  return typeof id === 'string' && typeof name === 'string' && isInteger(count) ? { id, name, count } : null
}

function reminderSlot(value: unknown): ReminderSlot | null {
  if (typeof value !== 'object' || value === null) return null
  const { slotAt, triggerDueAt, total, decks } = value as Record<string, unknown>
  if (!isInteger(slotAt) || !isInteger(triggerDueAt) || !isInteger(total) || !Array.isArray(decks)) return null
  return { slotAt, triggerDueAt, total, decks: decks.map(deckLine).filter((line): line is ReminderDeckLine => line !== null) }
}

export function parseReminderDeviceState(text: string | null): ReminderDeviceSnapshot {
  if (text === null) return EMPTY
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return EMPTY
    const { lastVisitAt, ownerId, slots, deliveredReported, permissionAsked } = value as Record<string, unknown>
    const owner = typeof ownerId === 'string' && ownerId !== '' ? ownerId : null
    return {
      lastVisitAt: instant(lastVisitAt),
      ownerId: owner,
      slots: owner !== null && Array.isArray(slots) ? slots.map(reminderSlot).filter((slot): slot is ReminderSlot => slot !== null) : [],
      deliveredReported: owner !== null && Array.isArray(deliveredReported) ? deliveredReported.filter(isInteger) : [],
      permissionAsked: permissionAsked === true,
    }
  } catch {
    return EMPTY
  }
}

function shownSlots(snapshot: ReminderDeviceSnapshot, now: Date, ownerId: string): ReminderSlot[] {
  if (snapshot.ownerId !== ownerId) return []
  return snapshot.slots.filter((slot) => slot.slotAt <= now.getTime()).slice(-REMINDER_KEPT_SHOWN_SLOTS)
}

export function createReminderDeviceState(storage: StateStorage | undefined): ReminderDeviceState {
  let memory: ReminderDeviceSnapshot | null = null
  const listeners = new Set<() => void>()

  const read = (): ReminderDeviceSnapshot => {
    if (memory !== null) return memory
    try {
      return parseReminderDeviceState(storage?.getItem(REMINDER_DEVICE_STATE_KEY) ?? null)
    } catch {
      return EMPTY
    }
  }
  const write = (next: ReminderDeviceSnapshot) => {
    const text = JSON.stringify({ ...next, lastVisitAt: next.lastVisitAt?.toISOString() ?? null })
    try {
      if (storage === undefined) throw new Error('no storage')
      storage.setItem(REMINDER_DEVICE_STATE_KEY, text)
      memory = null
    } catch {
      memory = next
    }
    for (const listener of listeners) listener()
  }

  const lastNotifiedAt = (now: Date, ownerId: string): Date | null => {
    const latest = shownSlots(read(), now, ownerId).at(-1)
    return latest === undefined ? null : new Date(latest.slotAt)
  }

  return {
    read,
    lastNotifiedAt,
    slot: (ownerId, slotAt) => {
      const snapshot = read()
      return snapshot.ownerId === ownerId ? (snapshot.slots.find((slot) => slot.slotAt === slotAt) ?? null) : null
    },
    recordVisit: (at) => write({ ...read(), lastVisitAt: at }),
    recordScheduled: (slots, now, ownerId) => {
      const snapshot = read()
      const planned = new Set(slots.map((slot) => slot.slotAt))
      const kept = shownSlots(snapshot, now, ownerId).filter((slot) => !planned.has(slot.slotAt))
      const next = [...kept, ...slots].sort((a, b) => a.slotAt - b.slotAt)
      const present = new Set(next.map((slot) => slot.slotAt))
      const reported = snapshot.ownerId === ownerId ? snapshot.deliveredReported.filter((slotAt) => present.has(slotAt)) : []
      write({ ...snapshot, ownerId, slots: next, deliveredReported: reported })
    },
    recordDeliveredReported: (ownerId, slotAts) => {
      const snapshot = read()
      if (snapshot.ownerId !== ownerId) return
      const present = new Set(snapshot.slots.map((slot) => slot.slotAt))
      const reported = new Set(snapshot.deliveredReported)
      for (const slotAt of slotAts) if (present.has(slotAt)) reported.add(slotAt)
      write({ ...snapshot, deliveredReported: [...reported].sort((a, b) => a - b) })
    },
    recordPermissionAsked: () => write({ ...read(), permissionAsked: true }),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

function safeLocalStorage(): StateStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export const reminderDeviceState: ReminderDeviceState = createReminderDeviceState(safeLocalStorage())

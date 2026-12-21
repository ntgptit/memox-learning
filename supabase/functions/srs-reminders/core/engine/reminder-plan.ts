import { assertTimeZone, zonedDate, zonedLocalToInstant, zonedMinuteOfDay } from './zoned.ts'

const MS_PER_MINUTE = 60_000
const MS_PER_DAY = 86_400_000

export interface ReminderWindow {
  startMinute: number
  endMinute: number
}

export const DEFAULT_REMINDER_WINDOW: ReminderWindow = { startMinute: 8 * 60, endMinute: 21 * 60 }

export const REMINDER_MAX_WINDOWS = 4

export interface ReminderDeck {
  id: string
  name: string
  dueAt: readonly Date[]
}

export interface ReminderPlanInput {
  now: Date
  timeZone: string
  enabled: boolean
  windows: readonly ReminderWindow[]
  decks: readonly ReminderDeck[]
  smallestIntervalMs: number | null
  lastVisitAt: Date | null
  lastNotifiedAt: Date | null
}

export interface ReminderDeckLine {
  id: string
  name: string
  count: number
}

export interface ReminderNotification {
  at: Date
  triggerDueAt: Date
  decks: ReminderDeckLine[]
  total: number
}

export const REMINDER_MAX_NOTIFICATIONS = 48
export const REMINDER_INACTIVITY_DAYS = 22
export const REMINDER_NEW_DUE_GAP_MS = 60_000
const SHORT_SPACING_MS = 5 * MS_PER_MINUTE
const LONG_SPACING_MS = 60 * MS_PER_MINUTE

export function reminderSpacingMs(smallestIntervalMs: number | null): number {
  return smallestIntervalMs !== null && smallestIntervalMs <= LONG_SPACING_MS ? SHORT_SPACING_MS : LONG_SPACING_MS
}

function assertWindow({ startMinute, endMinute }: ReminderWindow): void {
  for (const minute of [startMinute, endMinute]) {
    if (!Number.isInteger(minute) || minute < 0 || minute >= 24 * 60) throw new RangeError(`Invalid reminder window minute: ${minute}`)
  }
}

export function isInReminderWindow(instant: Date, window: ReminderWindow, timeZone: string): boolean {
  const { startMinute, endMinute } = window
  if (startMinute === endMinute) return true
  const minute = zonedMinuteOfDay(instant.getTime(), timeZone)
  if (startMinute < endMinute) return minute >= startMinute && minute < endMinute
  return minute >= startMinute || minute < endMinute
}

function nextWindowStart(instant: Date, startMinute: number, timeZone: string): Date {
  const hours = Math.floor(startMinute / 60)
  const minutes = startMinute % 60
  const date = zonedDate(instant.getTime(), timeZone)
  const today = zonedLocalToInstant(date, hours, minutes, timeZone)
  if (today > instant.getTime()) return new Date(today)
  return new Date(zonedLocalToInstant({ ...date, day: date.day + 1 }, hours, minutes, timeZone))
}

export function intoReminderWindow(instant: Date, window: ReminderWindow, timeZone: string): Date {
  return isInReminderWindow(instant, window, timeZone) ? instant : nextWindowStart(instant, window.startMinute, timeZone)
}

export function intoReminderWindows(instant: Date, windows: readonly ReminderWindow[], timeZone: string): Date {
  if (windows.some((window) => isInReminderWindow(instant, window, timeZone))) return instant
  return new Date(Math.min(...windows.map((window) => nextWindowStart(instant, window.startMinute, timeZone).getTime())))
}

function contentAt(at: number, triggerDueAt: number, decks: readonly ReminderDeck[]): ReminderNotification {
  const lines: ReminderDeckLine[] = []
  for (const deck of decks) {
    const count = deck.dueAt.filter((due) => due.getTime() < at).length
    if (count > 0) lines.push({ id: deck.id, name: deck.name, count })
  }
  return { at: new Date(at), triggerDueAt: new Date(triggerDueAt), decks: lines, total: lines.reduce((sum, line) => sum + line.count, 0) }
}

export function reminderPlan(input: ReminderPlanInput): ReminderNotification[] {
  if (!input.enabled) return []
  if (input.windows.length === 0 || input.windows.length > REMINDER_MAX_WINDOWS) throw new RangeError(`A reminder plan takes 1 to ${REMINDER_MAX_WINDOWS} windows, got ${input.windows.length}`)
  input.windows.forEach(assertWindow)
  assertTimeZone(input.timeZone)
  const now = input.now.getTime()
  const visit = input.lastVisitAt === null ? now : Math.min(input.lastVisitAt.getTime(), now)
  const horizon = visit + REMINDER_INACTIVITY_DAYS * MS_PER_DAY
  const spacing = reminderSpacingMs(input.smallestIntervalMs)
  const dues = input.decks.flatMap((deck) => deck.dueAt.map((due) => due.getTime())).sort((a, b) => a - b)

  const slots: { at: number; triggerDueAt: number }[] = []
  let previous = input.lastNotifiedAt?.getTime() ?? null
  for (const due of dues) {
    if (slots.length === REMINDER_MAX_NOTIFICATIONS) break
    if (previous !== null && due < previous + REMINDER_NEW_DUE_GAP_MS) continue
    let at = Math.max(due + 1, now)
    if (previous !== null) at = Math.max(at, previous + spacing)
    at = intoReminderWindows(new Date(at), input.windows, input.timeZone).getTime()
    if (at >= horizon) break
    slots.push({ at, triggerDueAt: due })
    previous = at
  }
  return slots.map((slot) => contentAt(slot.at, slot.triggerDueAt, input.decks))
}

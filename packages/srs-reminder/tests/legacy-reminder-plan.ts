import type { ReminderDeck, ReminderWindow } from '../src/index.ts'

const MS_PER_MINUTE = 60_000
const MS_PER_DAY = 86_400_000

export interface LegacyInput {
  now: Date
  enabled: boolean
  windows: readonly ReminderWindow[]
  decks: readonly ReminderDeck[]
  smallestIntervalMs: number | null
  lastVisitAt: Date | null
  lastNotifiedAt: Date | null
}

function localMinuteOfDay(instant: Date): number {
  return instant.getHours() * 60 + instant.getMinutes() + instant.getSeconds() / 60 + instant.getMilliseconds() / MS_PER_MINUTE
}

function inWindow(instant: Date, { startMinute, endMinute }: ReminderWindow): boolean {
  if (startMinute === endMinute) return true
  const minute = localMinuteOfDay(instant)
  if (startMinute < endMinute) return minute >= startMinute && minute < endMinute
  return minute >= startMinute || minute < endMinute
}

function nextWindowStart(instant: Date, startMinute: number): Date {
  const hours = Math.floor(startMinute / 60)
  const minutes = startMinute % 60
  const today = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate(), hours, minutes)
  if (today.getTime() > instant.getTime()) return today
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + 1, hours, minutes)
}

function intoWindows(instant: Date, windows: readonly ReminderWindow[]): Date {
  if (windows.some((window) => inWindow(instant, window))) return instant
  return new Date(Math.min(...windows.map((window) => nextWindowStart(instant, window.startMinute).getTime())))
}

export function legacyReminderInstants(input: LegacyInput): number[] {
  if (!input.enabled) return []
  const now = input.now.getTime()
  const visit = input.lastVisitAt === null ? now : Math.min(input.lastVisitAt.getTime(), now)
  const horizon = visit + 22 * MS_PER_DAY
  const spacing = input.smallestIntervalMs !== null && input.smallestIntervalMs <= 60 * MS_PER_MINUTE ? 5 * MS_PER_MINUTE : 60 * MS_PER_MINUTE
  const dues = input.decks.flatMap((deck) => deck.dueAt.map((due) => due.getTime())).sort((a, b) => a - b)
  const instants: number[] = []
  let previous = input.lastNotifiedAt?.getTime() ?? null
  for (const due of dues) {
    if (instants.length === 48) break
    if (previous !== null && due < previous + 60_000) continue
    let at = Math.max(due + 1, now)
    if (previous !== null) at = Math.max(at, previous + spacing)
    at = intoWindows(new Date(at), input.windows).getTime()
    if (at >= horizon) break
    instants.push(at)
    previous = at
  }
  return instants
}

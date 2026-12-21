import { assertTimeZone, reminderPlan, reminderSettingFrom, type ReminderDeck } from './engine/index.ts'

export interface ClaimedDeck {
  id: string
  first_name: string
  second_name: string
  due: number[]
}

export interface ClaimedDevice {
  id: string
  endpoint: string
  keys: { p256dh: string; auth: string } | null
}

/** One row of fc_srs_claim_reminder_batch (supabase/schemas/public/functions/srs/fc_srs_claim_reminder_batch.sql). */
export interface ClaimedSchedule {
  user_id: string
  lease_id: string
  claimed_version: number
  time_zone: string | null
  previous_reminder_at: string | null
  last_active_at: string | null
  last_reminded_at: string | null
  reminder_enabled: unknown
  reminder_windows: unknown
  smallest_interval_ms: number | null
  decks: ClaimedDeck[]
  web_push_devices: ClaimedDevice[]
}

export interface PlannedReminder {
  trigger_due_at: number
  slot_at: number
  total: number
  decks: { id: string; name: string; count: number }[]
}

export interface ReminderRunResult {
  reminder: PlannedReminder | null
  nextReminderAt: Date | null
}

/** A slot missed by more than this (downtime, backlog) is spread instead of sent at once (design section 3.3.4). */
export const REMINDER_BACKLOG_AFTER_MS = 30 * 60_000
export const REMINDER_BACKLOG_SPREAD_MINUTES = 15

const NOTHING: ReminderRunResult = { reminder: null, nextReminderAt: null }

/** The same delay for a learner every time, spread over 0..14 minutes (FNV-1a of the user id). */
export function backlogDelayMs(userId: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < userId.length; index += 1) {
    hash ^= userId.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return (hash % REMINDER_BACKLOG_SPREAD_MINUTES) * 60_000
}

function deckName(deck: ClaimedDeck): string {
  return deck.first_name.trim() !== '' ? deck.first_name : deck.second_name
}

function isValidZone(timeZone: string): boolean {
  try {
    assertTimeZone(timeZone)
    return true
  } catch {
    return false
  }
}

function instantOrNull(value: string | null): Date | null {
  if (value === null) return null
  const instant = new Date(value)
  return Number.isNaN(instant.getTime()) ? null : instant
}

/**
 * Runs the shared reminder engine for one claimed learner at `now`: the reminder due now (at most one, never a past slot) and the
 * next slot to store. Same inputs as the device (section 3.4), so both derive the same trigger due instant and event key.
 */
export function planReminderRun(claim: ClaimedSchedule, now: Date): ReminderRunResult {
  if (claim.time_zone === null || !isValidZone(claim.time_zone)) return NOTHING
  const setting = reminderSettingFrom(claim.reminder_enabled, claim.reminder_windows)
  if (!setting.enabled) return NOTHING
  const decks: ReminderDeck[] = claim.decks.map((deck) => ({ id: deck.id, name: deckName(deck), dueAt: deck.due.map((due) => new Date(due)) }))
  const plan = reminderPlan({
    now,
    timeZone: claim.time_zone,
    enabled: true,
    windows: setting.windows,
    decks,
    smallestIntervalMs: claim.smallest_interval_ms,
    lastVisitAt: instantOrNull(claim.last_active_at),
    lastNotifiedAt: instantOrNull(claim.last_reminded_at),
  })
  const [first, second] = plan
  if (first === undefined) return NOTHING
  if (first.at.getTime() > now.getTime()) return { reminder: null, nextReminderAt: first.at }

  const previous = instantOrNull(claim.previous_reminder_at)
  const delay = backlogDelayMs(claim.user_id)
  if (previous !== null && previous.getTime() < now.getTime() - REMINDER_BACKLOG_AFTER_MS && delay > 0) {
    return { reminder: null, nextReminderAt: new Date(now.getTime() + delay) }
  }
  return {
    reminder: {
      trigger_due_at: first.triggerDueAt.getTime(),
      slot_at: first.at.getTime(),
      total: first.total,
      decks: first.decks.map((line) => ({ id: line.id, name: line.name, count: line.count })),
    },
    nextReminderAt: second?.at ?? null,
  }
}

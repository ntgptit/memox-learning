import { afterAll, describe, expect, it } from 'vitest'

import { reminderPlan, zonedLocalToInstant, type ReminderDeck, type ReminderWindow } from '../src/index.ts'
import { legacyReminderInstants, type LegacyInput } from './legacy-reminder-plan.ts'

const ZONES = ['Asia/Ho_Chi_Minh', 'Asia/Seoul', 'America/New_York', 'Europe/Berlin', 'Australia/Lord_Howe', 'UTC'] as const
const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 3_600_000

const START_INSTANTS = [
  '2026-03-07T12:00:00Z',
  '2026-03-28T12:00:00Z',
  '2026-04-04T09:00:00Z',
  '2026-10-03T09:00:00Z',
  '2026-10-24T12:00:00Z',
  '2026-10-31T12:00:00Z',
  '2026-11-14T03:00:00Z',
].map((iso) => new Date(iso).getTime())

const WINDOW_SETS: readonly (readonly ReminderWindow[])[] = [
  [{ startMinute: 8 * 60, endMinute: 21 * 60 }],
  [{ startMinute: 1 * 60 + 30, endMinute: 3 * 60 }],
  [{ startMinute: 22 * 60, endMinute: 2 * 60 + 30 }],
  [{ startMinute: 2 * 60 + 15, endMinute: 2 * 60 + 45 }, { startMinute: 12 * 60, endMinute: 13 * 60 }],
  [{ startMinute: 0, endMinute: 0 }],
]

function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

function scenario(start: number, windows: readonly ReminderWindow[], seed: number): LegacyInput {
  const random = seededRandom(seed)
  const decks: ReminderDeck[] = ['a', 'b', 'c'].map((id) => ({
    id,
    name: id,
    dueAt: Array.from({ length: 1 + Math.floor(random() * 12) }, () => new Date(start + Math.floor((random() * 80 - 8) * MS_PER_HOUR) + Math.floor(random() * MS_PER_MINUTE))),
  }))
  const shortBox = random() < 0.5
  return {
    now: new Date(start),
    enabled: true,
    windows,
    decks,
    smallestIntervalMs: shortBox ? 45 * MS_PER_MINUTE : 86_400_000,
    lastVisitAt: new Date(start - Math.floor(random() * 30) * 86_400_000),
    lastNotifiedAt: random() < 0.5 ? null : new Date(start - Math.floor(random() * 3 * MS_PER_HOUR)),
  }
}

const previousZone = process.env.TZ

afterAll(() => {
  if (previousZone === undefined) delete process.env.TZ
  else process.env.TZ = previousZone
})

describe('the zone-aware engine matches the device-local engine it replaces', () => {
  for (const zone of ZONES) {
    it(`gives the same instants in ${zone} around daylight-saving changes`, () => {
      process.env.TZ = zone
      let compared = 0
      for (const start of START_INSTANTS) {
        for (const [windowIndex, windows] of WINDOW_SETS.entries()) {
          for (let seed = 1; seed <= 12; seed += 1) {
            const input = scenario(start, windows, seed * 97 + windowIndex)
            const legacy = legacyReminderInstants(input)
            const zoned = reminderPlan({ ...input, timeZone: zone }).map((notification) => notification.at.getTime())
            expect(zoned, `${zone} ${new Date(start).toISOString()} windows ${windowIndex} seed ${seed}`).toEqual(legacy)
            compared += legacy.length
          }
        }
      }
      expect(compared).toBeGreaterThan(100)
    })
  }
})

describe('zonedLocalToInstant follows JavaScript local dates on a clock change', () => {
  for (const zone of ZONES) {
    it(`resolves skipped and repeated wall times in ${zone} like new Date(...)`, () => {
      process.env.TZ = zone
      for (const start of START_INSTANTS) {
        for (let dayOffset = -2; dayOffset <= 2; dayOffset += 1) {
          for (let minuteOfDay = 0; minuteOfDay < 24 * 60; minuteOfDay += 15) {
            const reference = new Date(start)
            const year = reference.getFullYear()
            const monthIndex = reference.getMonth()
            const day = reference.getDate() + dayOffset
            const hours = Math.floor(minuteOfDay / 60)
            const minutes = minuteOfDay % 60
            expect(zonedLocalToInstant({ year, monthIndex, day }, hours, minutes, zone)).toBe(new Date(year, monthIndex, day, hours, minutes).getTime())
          }
        }
      }
    })
  }
})

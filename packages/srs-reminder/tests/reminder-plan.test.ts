import { afterAll, beforeAll, describe, expect, it } from 'vitest'


import {
  DEFAULT_REMINDER_WINDOW,
  intoReminderWindow,
  intoReminderWindows,
  isInReminderWindow,
  REMINDER_MAX_NOTIFICATIONS,
  reminderPlan,
  reminderSpacingMs,
  type ReminderDeck,
  type ReminderPlanInput,
} from '../src/index.ts'

const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 3_600_000
const MS_PER_DAY = 86_400_000
const systemZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const local = (day: number, hours: number, minutes = 0, seconds = 0, ms = 0) => new Date(2026, 10, day, hours, minutes, seconds, ms)
const plus = (date: Date, ms: number) => new Date(date.getTime() + ms)
const DAY_INTERVAL = MS_PER_DAY

function input(overrides: Partial<ReminderPlanInput> & { decks: readonly ReminderDeck[] }): ReminderPlanInput {
  const now = overrides.now ?? local(14, 10)
  return { now, timeZone: systemZone(), enabled: true, windows: [DEFAULT_REMINDER_WINDOW], smallestIntervalMs: DAY_INTERVAL, lastVisitAt: now, lastNotifiedAt: null, ...overrides }
}

const deck = (id: string, ...dueAt: Date[]): ReminderDeck => ({ id, name: `Deck ${id}`, dueAt })
const instants = (plan: ReturnType<typeof reminderPlan>) => plan.map((notification) => notification.at.getTime())
const contents = (plan: ReturnType<typeof reminderPlan>) => plan.map(({ at, decks, total }) => ({ at, decks, total }))

describe('reminderSpacingMs', () => {
  it('is 60 min for the seeded day intervals, 61 min, or no learning box; 5 min up to an hour (TC-SREM-004)', () => {
    expect(reminderSpacingMs(DAY_INTERVAL)).toBe(60 * MS_PER_MINUTE)
    expect(reminderSpacingMs(61 * MS_PER_MINUTE)).toBe(60 * MS_PER_MINUTE)
    expect(reminderSpacingMs(null)).toBe(60 * MS_PER_MINUTE)
    expect(reminderSpacingMs(60 * MS_PER_MINUTE)).toBe(5 * MS_PER_MINUTE)
    expect(reminderSpacingMs(45 * MS_PER_MINUTE)).toBe(5 * MS_PER_MINUTE)
  })
})

describe('the notification window', () => {
  it('includes its start and excludes its end', () => {
    expect(isInReminderWindow(local(14, 8), DEFAULT_REMINDER_WINDOW, systemZone())).toBe(true)
    expect(isInReminderWindow(local(14, 20, 59, 59, 999), DEFAULT_REMINDER_WINDOW, systemZone())).toBe(true)
    expect(isInReminderWindow(local(14, 21), DEFAULT_REMINDER_WINDOW, systemZone())).toBe(false)
    expect(isInReminderWindow(local(14, 7, 59), DEFAULT_REMINDER_WINDOW, systemZone())).toBe(false)
  })

  it('crosses midnight when the start is after the end, and is the whole day when they are equal', () => {
    const night = { startMinute: 22 * 60, endMinute: 2 * 60 }
    expect(isInReminderWindow(local(14, 23), night, systemZone())).toBe(true)
    expect(isInReminderWindow(local(15, 1), night, systemZone())).toBe(true)
    expect(isInReminderWindow(local(15, 3), night, systemZone())).toBe(false)
    expect(intoReminderWindow(local(15, 3), night, systemZone())).toEqual(local(15, 22))
    expect(isInReminderWindow(local(15, 3), { startMinute: 600, endMinute: 600 }, systemZone())).toBe(true)
  })

  it('rejects minutes outside the day', () => {
    expect(() => reminderPlan(input({ windows: [{ startMinute: 0, endMinute: 1440 }], decks: [] }))).toThrow(RangeError)
    expect(() => reminderPlan(input({ windows: [{ startMinute: 1.5, endMinute: 60 }], decks: [] }))).toThrow(RangeError)
  })
})

describe('reminderPlan', () => {
  it('notifies a due instant inside the window when it becomes overdue', () => {
    const due = local(14, 12)
    const [notification] = contents(reminderPlan(input({ decks: [deck('a', due)] })))
    expect(notification).toEqual({ at: plus(due, 1), decks: [{ id: 'a', name: 'Deck a', count: 1 }], total: 1 })
  })

  it('gives one notification now for cards already overdue in two decks (TC-SREM-014)', () => {
    const now = local(14, 10)
    const plan = contents(reminderPlan(input({ now, decks: [deck('a', plus(now, -3 * MS_PER_HOUR)), deck('b', plus(now, -MS_PER_HOUR))] })))
    expect(plan).toEqual([
      {
        at: now,
        decks: [
          { id: 'a', name: 'Deck a', count: 1 },
          { id: 'b', name: 'Deck b', count: 1 },
        ],
        total: 2,
      },
    ])
  })

  it('moves a due instant outside the window to the next window start', () => {
    expect(instants(reminderPlan(input({ decks: [deck('a', local(14, 23, 40))] })))).toEqual([local(15, 8).getTime()])
  })

  it('merges every instant of a closed window into the 08:00 notification', () => {
    const plan = contents(reminderPlan(input({ decks: [deck('a', local(14, 23, 40), local(15, 6, 50)), deck('b', local(15, 2, 15))] })))
    expect(plan).toEqual([
      {
        at: local(15, 8),
        decks: [
          { id: 'a', name: 'Deck a', count: 2 },
          { id: 'b', name: 'Deck b', count: 1 },
        ],
        total: 3,
      },
    ])
  })

  it('uses a window across midnight: 01:00 is notified at 01:00, 03:00 at 22:00', () => {
    const night = { startMinute: 22 * 60, endMinute: 2 * 60 }
    const plan = reminderPlan(input({ now: local(14, 23), windows: [night], decks: [deck('a', local(15, 1), local(15, 3))] }))
    expect(instants(plan)).toEqual([plus(local(15, 1), 1).getTime(), local(15, 22).getTime()])
    expect(plan.map((notification) => notification.total)).toEqual([1, 2])
  })

  it('keeps a due instant within 60 000 ms of the last notification for the next one (TC-SREM-014)', () => {
    const last = local(14, 9)
    const close = plus(last, 59_999)
    const later = local(14, 12)
    expect(reminderPlan(input({ lastNotifiedAt: last, decks: [deck('a', close, close)] }))).toEqual([])
    expect(contents(reminderPlan(input({ lastNotifiedAt: last, decks: [deck('a', close, close, later)] })))).toEqual([
      { at: plus(later, 1), decks: [{ id: 'a', name: 'Deck a', count: 3 }], total: 3 },
    ])
    expect(reminderPlan(input({ lastNotifiedAt: last, decks: [deck('a', plus(last, -1))] }))).toEqual([])
  })

  it('gives a due instant 60 000 ms after the last notification its own notification, after the spacing', () => {
    const now = local(14, 10)
    const last = plus(now, -MS_PER_MINUTE)
    const plan = reminderPlan(input({ now, lastNotifiedAt: last, smallestIntervalMs: 45 * MS_PER_MINUTE, decks: [deck('a', plus(last, 60_000))] }))
    expect(instants(plan)).toEqual([plus(last, 5 * MS_PER_MINUTE).getTime()])
  })

  it('spaces notifications 60 min apart, or 5 min with a short learning box', () => {
    const dues = [local(14, 12), local(14, 12, 10), local(14, 12, 20)]
    expect(instants(reminderPlan(input({ decks: [deck('a', ...dues)] })))).toEqual([plus(local(14, 12), 1).getTime(), plus(local(14, 13), 1).getTime()])
    const short = reminderPlan(input({ smallestIntervalMs: 45 * MS_PER_MINUTE, decks: [deck('a', ...dues)] }))
    expect(instants(short)).toEqual(dues.map((due) => plus(due, 1).getTime()))
    expect(short.map((notification) => notification.total)).toEqual([1, 2, 3])
  })

  it('moves a notification pushed past the window end by the spacing to the next window start', () => {
    const plan = reminderPlan(input({ decks: [deck('a', local(14, 20, 30), local(14, 20, 45))] }))
    expect(instants(plan)).toEqual([plus(local(14, 20, 30), 1).getTime(), local(15, 8).getTime()])
  })

  it('counts a card due exactly at a notification instant only in a later one (TC-SREM-012)', () => {
    const plan = contents(reminderPlan(input({ decks: [deck('a', local(14, 23)), deck('b', local(15, 8))] })))
    expect(plan[0]).toEqual({ at: local(15, 8), decks: [{ id: 'a', name: 'Deck a', count: 1 }], total: 1 })
    expect(plan).toHaveLength(1)
  })

  it('plans nothing at or after the last visit + 22 days', () => {
    const now = local(14, 10)
    const lastVisitAt = plus(now, -22 * MS_PER_DAY)
    expect(reminderPlan(input({ now, lastVisitAt, decks: [deck('a', plus(now, -MS_PER_HOUR))] }))).toEqual([])

    const recent = plus(now, -21 * MS_PER_DAY)
    const dues = [plus(now, MS_PER_HOUR), plus(now, 2 * MS_PER_DAY)]
    expect(instants(reminderPlan(input({ now, lastVisitAt: recent, decks: [deck('a', ...dues)] })))).toEqual([plus(dues[0]!, 1).getTime()])
  })

  it('treats a last visit in the future (clock set back) as now', () => {
    const now = local(14, 10)
    const plan = reminderPlan(input({ now, lastVisitAt: plus(now, 3 * MS_PER_DAY), decks: [deck('a', plus(now, 23 * MS_PER_DAY))] }))
    expect(plan).toEqual([])
  })

  it('stops at 48 notifications', () => {
    const dues = Array.from({ length: 100 }, (_, index) => plus(local(14, 12), index * MS_PER_DAY))
    const plan = reminderPlan(input({ lastVisitAt: local(14, 10), decks: [deck('a', ...dues.slice(0, 20))] }))
    expect(plan).toHaveLength(20)
    const short = reminderPlan(
      input({
        smallestIntervalMs: 45 * MS_PER_MINUTE,
        decks: [deck('a', ...Array.from({ length: 100 }, (_, index) => plus(local(14, 12), index * 5 * MS_PER_MINUTE)))],
      }),
    )
    expect(short).toHaveLength(REMINDER_MAX_NOTIFICATIONS)
  })

  it('is empty when disabled or when there is no learning card', () => {
    expect(reminderPlan(input({ enabled: false, decks: [deck('a', local(14, 12))] }))).toEqual([])
    expect(reminderPlan(input({ decks: [] }))).toEqual([])
    expect(reminderPlan(input({ decks: [deck('a')] }))).toEqual([])
  })
})

describe('reminderPlan with several windows (owner, 2026-11-14)', () => {
  const morning = { startMinute: 7 * 60, endMinute: 8 * 60 }
  const noon = { startMinute: 12 * 60, endMinute: 13 * 60 }
  const evening = { startMinute: 20 * 60, endMinute: 22 * 60 }

  it('notifies inside any window and defers to the nearest next window start', () => {
    const windows = [morning, noon, evening]
    expect(intoReminderWindows(local(14, 7, 30), windows, systemZone())).toEqual(local(14, 7, 30))
    expect(intoReminderWindows(local(14, 9), windows, systemZone())).toEqual(local(14, 12))
    expect(intoReminderWindows(local(14, 14), windows, systemZone())).toEqual(local(14, 20))
    expect(intoReminderWindows(local(14, 23), windows, systemZone())).toEqual(local(15, 7))
    expect(instants(reminderPlan(input({ now: local(14, 6), windows, decks: [deck('a', local(14, 9), local(14, 15), local(14, 21))] })))).toEqual([
      local(14, 12).getTime(),
      local(14, 20).getTime(),
      plus(local(14, 21), 1).getTime(),
    ])
  })

  it('treats overlapping windows as their union', () => {
    const windows = [{ startMinute: 8 * 60, endMinute: 12 * 60 }, { startMinute: 10 * 60, endMinute: 14 * 60 }]
    expect(isInReminderWindow(local(14, 13), windows[1]!, systemZone())).toBe(true)
    expect(intoReminderWindows(local(14, 13), windows, systemZone())).toEqual(local(14, 13))
    expect(intoReminderWindows(local(14, 15), windows, systemZone())).toEqual(local(15, 8))
  })

  it('takes 1 to 4 windows', () => {
    expect(() => reminderPlan(input({ windows: [], decks: [] }))).toThrow(RangeError)
    expect(() => reminderPlan(input({ windows: [morning, noon, evening, morning, noon], decks: [] }))).toThrow(RangeError)
    expect(reminderPlan(input({ windows: [morning, noon, evening, morning], decks: [] }))).toEqual([])
  })
})

describe('reminderPlan on a daylight-saving change', () => {
  const previousZone = process.env.TZ
  beforeAll(() => {
    process.env.TZ = 'America/New_York'
  })
  afterAll(() => {
    if (previousZone === undefined) delete process.env.TZ
    else process.env.TZ = previousZone
  })

  it('finds the next window start on the local calendar, not 24 h later', () => {
    const due = new Date('2026-03-08T03:40:00Z')
    const plan = reminderPlan(input({ now: new Date('2026-03-07T15:00:00Z'), decks: [deck('a', due)] }))
    expect(plan.map((notification) => notification.at.toISOString())).toEqual(['2026-03-08T12:00:00.000Z'])
  })
})

describe('reminderPlan names the due instant that started each notification', () => {
  it('returns the first due card of every notification as its trigger', () => {
    const short = reminderPlan(input({ smallestIntervalMs: 45 * MS_PER_MINUTE, decks: [deck('a', local(14, 12), local(14, 12, 0, 30), local(14, 12, 10))] }))
    expect(short.map((notification) => notification.triggerDueAt)).toEqual([local(14, 12), local(14, 12, 10)])
    expect(short.map((notification) => notification.at)).toEqual([plus(local(14, 12), 1), plus(local(14, 12, 10), 1)])
  })

  it('keeps the trigger of a notification moved to the next window start', () => {
    const [notification] = reminderPlan(input({ decks: [deck('a', local(14, 23, 40), local(15, 6, 50))] }))
    expect(notification?.triggerDueAt).toEqual(local(14, 23, 40))
    expect(notification?.at).toEqual(local(15, 8))
  })

  it('gives the same trigger whatever the planning instant, so device and server agree', () => {
    const due = local(14, 9)
    const early = reminderPlan(input({ now: local(14, 10), decks: [deck('a', due)] }))
    const late = reminderPlan(input({ now: local(14, 10, 7), decks: [deck('a', due)] }))
    expect(early[0]?.triggerDueAt).toEqual(due)
    expect(late[0]?.triggerDueAt).toEqual(due)
    expect(early[0]?.at).not.toEqual(late[0]?.at)
  })

  it('rejects an unknown time zone', () => {
    expect(() => reminderPlan(input({ timeZone: 'Mars/Olympus', decks: [] }))).toThrow(RangeError)
  })
})

describe('reminderPlan in an explicit time zone', () => {
  it('uses the given zone, not the zone of the machine', () => {
    const due = new Date('2026-11-14T15:00:00Z')
    const seoul = reminderPlan({ ...input({ now: new Date('2026-11-14T14:00:00Z'), decks: [deck('a', due)] }), timeZone: 'Asia/Seoul' })
    const hanoi = reminderPlan({ ...input({ now: new Date('2026-11-14T14:00:00Z'), decks: [deck('a', due)] }), timeZone: 'Asia/Ho_Chi_Minh' })
    expect(seoul.map((notification) => notification.at.toISOString())).toEqual(['2026-11-14T23:00:00.000Z'])
    expect(hanoi.map((notification) => notification.at.toISOString())).toEqual(['2026-11-15T01:00:00.000Z'])
  })
})

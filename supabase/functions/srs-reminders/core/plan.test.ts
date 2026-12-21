import { describe, expect, it } from 'vitest'

import { backlogDelayMs, planReminderRun, type ClaimedSchedule } from './plan.ts'

const HOUR = 3_600_000
const NOW = new Date('2026-12-18T03:00:00Z')

function claim(overrides: Partial<ClaimedSchedule> = {}): ClaimedSchedule {
  return {
    user_id: '00000000-0000-4000-8000-0000000000c1',
    lease_id: 'lease-1',
    claimed_version: 3,
    time_zone: 'Asia/Seoul',
    previous_reminder_at: NOW.toISOString(),
    last_active_at: '2026-12-17T03:00:00Z',
    last_reminded_at: null,
    reminder_enabled: null,
    reminder_windows: null,
    smallest_interval_ms: HOUR,
    decks: [{ id: 'd1', first_name: '', second_name: 'Korean', due: [NOW.getTime() - 2 * HOUR, NOW.getTime() + 3 * HOUR] }],
    web_push_devices: [],
    ...overrides,
  }
}

describe('planReminderRun', () => {
  it('writes the reminder that is due now and stores the following slot', () => {
    const result = planReminderRun(claim(), NOW)
    expect(result.reminder).toEqual({
      trigger_due_at: NOW.getTime() - 2 * HOUR,
      slot_at: NOW.getTime(),
      total: 1,
      decks: [{ id: 'd1', name: 'Korean', count: 1 }],
    })
    expect(result.nextReminderAt?.getTime()).toBe(NOW.getTime() + 3 * HOUR + 1)
  })

  it('writes nothing and keeps the slot when the next one is ahead', () => {
    const due = NOW.getTime() + 2 * HOUR
    const result = planReminderRun(claim({ decks: [{ id: 'd1', first_name: 'Hàn', second_name: '', due: [due] }] }), NOW)
    expect(result.reminder).toBeNull()
    expect(result.nextReminderAt?.getTime()).toBe(due + 1)
  })

  it.each([30_000, 59_000])('never writes a reminder before its slot, even %i ms ahead (TC01): the next minute sends it', (ahead) => {
    const due = NOW.getTime() + ahead
    const decks = [{ id: 'd1', first_name: 'Hàn', second_name: '', due: [due] }]
    const early = planReminderRun(claim({ decks }), NOW)
    expect(early.reminder).toBeNull()
    expect(early.nextReminderAt?.getTime()).toBe(due + 1)
    const onTime = planReminderRun(claim({ decks }), new Date(due + 1))
    expect(onTime.reminder?.slot_at).toBe(due + 1)
  })

  it('uses the last reminder of any source so the spacing holds', () => {
    const decks = [{ id: 'd1', first_name: 'Hàn', second_name: '', due: [NOW.getTime() - 2 * HOUR, NOW.getTime() - 5 * 60_000] }]
    const result = planReminderRun(claim({ decks, last_reminded_at: new Date(NOW.getTime() - 10 * 60_000).toISOString(), smallest_interval_ms: 6 * HOUR }), NOW)
    expect(result.reminder).toBeNull()
    expect(result.nextReminderAt?.getTime()).toBe(NOW.getTime() + 50 * 60_000)
  })

  it('plans nothing without a time zone, when reminders are off, or with an unknown zone', () => {
    for (const overrides of [{ time_zone: null }, { reminder_enabled: false }, { time_zone: 'Not/AZone' }]) {
      expect(planReminderRun(claim(overrides), NOW)).toEqual({ reminder: null, nextReminderAt: null })
    }
  })

  it('follows the stored reminder windows in the learner zone', () => {
    const result = planReminderRun(claim({ reminder_windows: [{ start: '18:00', end: '20:00' }] }), NOW)
    expect(result.reminder).toBeNull()
    expect(result.nextReminderAt?.toISOString()).toBe('2026-12-18T09:00:00.000Z')
  })

  it('spreads a reminder missed for more than 30 minutes over the next 15 minutes, by learner', () => {
    const stale = claim({ previous_reminder_at: new Date(NOW.getTime() - 3 * HOUR).toISOString() })
    const delay = backlogDelayMs(stale.user_id)
    expect(delay).toBeGreaterThanOrEqual(0)
    expect(delay).toBeLessThan(15 * 60_000)
    const result = planReminderRun(stale, NOW)
    if (delay === 0) expect(result.reminder?.slot_at).toBe(NOW.getTime())
    else {
      expect(result.reminder).toBeNull()
      expect(result.nextReminderAt?.getTime()).toBe(NOW.getTime() + delay)
    }
  })

  it('gives different learners different delays and the same learner the same one', () => {
    const delays = new Set(Array.from({ length: 50 }, (_, index) => backlogDelayMs(`00000000-0000-4000-8000-${String(index).padStart(12, '0')}`)))
    expect(delays.size).toBeGreaterThan(5)
    expect(backlogDelayMs('abc')).toBe(backlogDelayMs('abc'))
  })

  it('passes every deck line and the total; the database keeps ten lines', () => {
    const decks = Array.from({ length: 12 }, (_, index) => ({ id: `d${index}`, first_name: `Deck ${index}`, second_name: '', due: [NOW.getTime() - HOUR] }))
    const result = planReminderRun(claim({ decks }), NOW)
    expect(result.reminder?.total).toBe(12)
    expect(result.reminder?.decks).toHaveLength(12)
  })
})

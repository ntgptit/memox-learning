import { describe, expect, it, vi } from 'vitest'

import { createReminderDeviceState, parseReminderDeviceState, REMINDER_DEVICE_STATE_KEY, type ReminderSlot, type StateStorage } from './reminder-device-state'

function memoryStorage(): StateStorage & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

const at = (iso: string) => new Date(iso)
const ms = (iso: string) => at(iso).getTime()
const slot = (iso: string, total = 1): ReminderSlot => ({ slotAt: ms(iso), triggerDueAt: ms(iso) - 60_000, total, decks: [{ id: 'd1', name: 'Tiếng Hàn', count: total }] })
const EMPTY = { lastVisitAt: null, ownerId: null, slots: [], deliveredReported: [], permissionAsked: false }

describe('reminder device state', () => {
  it('starts empty: no visit (the planner counts it as now) and no notification yet, as after cleared app data', () => {
    const state = createReminderDeviceState(memoryStorage())
    expect(state.read()).toEqual(EMPTY)
    expect(state.lastNotifiedAt(at('2026-11-14T10:00:00Z'), 'u1')).toBeNull()
  })

  it('keeps the last visit, the owner and the planned slots across a restart (a new store over the same storage)', () => {
    const storage = memoryStorage()
    const first = createReminderDeviceState(storage)
    const now = at('2026-11-14T10:00:00Z')
    first.recordVisit(now)
    first.recordScheduled([slot('2026-11-14T12:00:00Z'), slot('2026-11-15T01:00:00Z', 4)], now, 'u1')
    first.recordPermissionAsked()
    expect(createReminderDeviceState(storage).read()).toEqual({
      lastVisitAt: now,
      ownerId: 'u1',
      slots: [slot('2026-11-14T12:00:00Z'), slot('2026-11-15T01:00:00Z', 4)],
      deliveredReported: [],
      permissionAsked: true,
    })
  })

  it('reads the latest slot at or before now as the last notification of that account only', () => {
    const state = createReminderDeviceState(memoryStorage())
    state.recordScheduled([slot('2026-11-14T12:00:00Z'), slot('2026-11-14T13:00:00Z'), slot('2026-11-14T14:00:00Z')], at('2026-11-14T10:00:00Z'), 'u1')
    expect(state.lastNotifiedAt(at('2026-11-14T11:59:59Z'), 'u1')).toBeNull()
    expect(state.lastNotifiedAt(at('2026-11-14T13:00:00Z'), 'u1')).toEqual(at('2026-11-14T13:00:00Z'))
    expect(state.lastNotifiedAt(at('2026-11-14T20:00:00Z'), 'u1')).toEqual(at('2026-11-14T14:00:00Z'))
    expect(state.lastNotifiedAt(at('2026-11-14T20:00:00Z'), 'u2')).toBeNull()
  })

  it('keeps the slots already shown when a new plan replaces the old one, and drops the rest of the old plan', () => {
    const state = createReminderDeviceState(memoryStorage())
    state.recordScheduled([slot('2026-11-14T12:00:00Z'), slot('2026-11-14T13:00:00Z'), slot('2026-11-14T14:00:00Z')], at('2026-11-14T10:00:00Z'), 'u1')
    const now = at('2026-11-14T13:30:00Z')
    state.recordScheduled([slot('2026-11-14T15:00:00Z')], now, 'u1')
    expect(state.read().slots.map((s) => s.slotAt)).toEqual([ms('2026-11-14T12:00:00Z'), ms('2026-11-14T13:00:00Z'), ms('2026-11-14T15:00:00Z')])
    expect(state.lastNotifiedAt(now, 'u1')).toEqual(at('2026-11-14T13:00:00Z'))
  })

  it('keeps at most ten shown slots', () => {
    const state = createReminderDeviceState(memoryStorage())
    const shown = Array.from({ length: 12 }, (_, index) => slot(`2026-11-14T${String(index + 8).padStart(2, '0')}:00:00Z`))
    state.recordScheduled(shown, at('2026-11-14T07:00:00Z'), 'u1')
    state.recordScheduled([], at('2026-11-14T22:00:00Z'), 'u1')
    expect(state.read().slots).toEqual(shown.slice(2))
  })

  it('starts over for another account: nothing of the previous account counts or is reported', () => {
    const state = createReminderDeviceState(memoryStorage())
    state.recordScheduled([slot('2026-11-14T12:00:00Z')], at('2026-11-14T10:00:00Z'), 'u1')
    state.recordDeliveredReported('u1', [ms('2026-11-14T12:00:00Z')])
    state.recordScheduled([slot('2026-11-14T18:00:00Z')], at('2026-11-14T13:00:00Z'), 'u2')
    expect(state.read()).toMatchObject({ ownerId: 'u2', slots: [slot('2026-11-14T18:00:00Z')], deliveredReported: [] })
    expect(state.slot('u1', ms('2026-11-14T12:00:00Z'))).toBeNull()
  })

  it('finds a slot of the account by its instant, for the receipts of a tap or of the tray', () => {
    const state = createReminderDeviceState(memoryStorage())
    state.recordScheduled([slot('2026-11-14T12:00:00Z', 3)], at('2026-11-14T10:00:00Z'), 'u1')
    expect(state.slot('u1', ms('2026-11-14T12:00:00Z'))).toEqual(slot('2026-11-14T12:00:00Z', 3))
    expect(state.slot('u2', ms('2026-11-14T12:00:00Z'))).toBeNull()
    expect(state.slot('u1', ms('2026-11-14T12:00:01Z'))).toBeNull()
  })

  it('remembers which delivered slots were reported, only for kept slots of the same account', () => {
    const state = createReminderDeviceState(memoryStorage())
    state.recordScheduled([slot('2026-11-14T12:00:00Z'), slot('2026-11-14T13:00:00Z')], at('2026-11-14T10:00:00Z'), 'u1')
    state.recordDeliveredReported('u1', [ms('2026-11-14T12:00:00Z'), ms('2026-11-14T09:00:00Z')])
    state.recordDeliveredReported('u2', [ms('2026-11-14T13:00:00Z')])
    expect(state.read().deliveredReported).toEqual([ms('2026-11-14T12:00:00Z')])
  })

  it('keeps an instant planned for now itself, which fires at once and is the last notification next time', () => {
    const state = createReminderDeviceState(memoryStorage())
    const now = at('2026-11-14T10:00:00Z')
    state.recordScheduled([slot('2026-11-14T10:00:00Z'), slot('2026-11-14T11:00:00Z')], now, 'u1')
    expect(state.lastNotifiedAt(now, 'u1')).toEqual(now)
  })

  it('tells watchers about every write', () => {
    const state = createReminderDeviceState(memoryStorage())
    const listener = vi.fn()
    const stop = state.subscribe(listener)
    state.recordVisit(at('2026-11-14T10:00:00Z'))
    state.recordScheduled([], at('2026-11-14T10:00:00Z'), 'u1')
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    state.recordVisit(at('2026-11-14T11:00:00Z'))
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('works for the page lifetime when storage throws or is missing', () => {
    const broken: StateStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    }
    for (const storage of [broken, undefined]) {
      const state = createReminderDeviceState(storage)
      state.recordVisit(at('2026-11-14T10:00:00Z'))
      expect(state.read().lastVisitAt).toEqual(at('2026-11-14T10:00:00Z'))
    }
  })

  it('reads anything it does not understand as nothing stored, and an older state without an owner as no slot', () => {
    expect(parseReminderDeviceState('not json')).toEqual(EMPTY)
    expect(parseReminderDeviceState('[1]')).toEqual(EMPTY)
    expect(parseReminderDeviceState(JSON.stringify({ lastVisitAt: 'later', scheduledAt: ['2026-11-14T12:00:00Z'], permissionAsked: true }))).toEqual({ ...EMPTY, permissionAsked: true })
    expect(
      parseReminderDeviceState(JSON.stringify({ ownerId: 'u1', slots: [slot('2026-11-14T12:00:00Z'), { slotAt: 'x' }, 5], deliveredReported: [ms('2026-11-14T12:00:00Z'), 'y'] })),
    ).toEqual({ ...EMPTY, ownerId: 'u1', slots: [slot('2026-11-14T12:00:00Z')], deliveredReported: [ms('2026-11-14T12:00:00Z')] })
    expect(REMINDER_DEVICE_STATE_KEY).toBe('studybloom.reminder-device-state')
  })
})

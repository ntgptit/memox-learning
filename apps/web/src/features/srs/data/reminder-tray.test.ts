import { describe, expect, it, vi } from 'vitest'

import type { DeliveredNotification, LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'

import { createReminderDeviceState, type ReminderSlot, type StateStorage } from './reminder-device-state'
import { REMINDER_ID_FIRST } from './reminder-scheduler'
import { reconcileReminderTray } from './reminder-tray'

function memoryStorage(): StateStorage {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

const NOW = new Date('2026-11-14T12:00:00Z')
const MIN = 60_000
const slot = (minutesAgo: number, total: number): ReminderSlot => ({
  slotAt: NOW.getTime() - minutesAgo * MIN,
  triggerDueAt: NOW.getTime() - (minutesAgo + 30) * MIN,
  total,
  decks: [{ id: 'd1', name: 'Tiếng Hàn', count: total }],
})
const shown = (id: number, owner: string | undefined, s: ReminderSlot): DeliveredNotification => ({
  id,
  extra: { kind: 'srs-reminder', ...(owner === undefined ? {} : { ownerId: owner }), slotAt: String(s.slotAt), triggerDueAt: String(s.triggerDueAt) },
})

function setup(tray: DeliveredNotification[]) {
  const deviceState = createReminderDeviceState(memoryStorage())
  deviceState.recordScheduled([slot(120, 2), slot(60, 3), slot(5, 4)], new Date(NOW.getTime() - 200 * MIN), 'u1')
  const removed: number[][] = []
  const notifications = {
    delivered: vi.fn(async () => tray),
    removeDelivered: vi.fn(async (ids: readonly number[]) => void removed.push([...ids])),
  } as unknown as LocalNotificationsApi
  const queueReceipt = vi.fn(async () => undefined)
  return { deviceState, notifications, removed, queueReceipt, run: () => reconcileReminderTray({ notifications, deviceState, ownerId: 'u1', queueReceipt, now: () => NOW }) }
}

describe('reconcileReminderTray', () => {
  it('reports each reminder of the account still in the tray as Delivered once, with the slot it stored', async () => {
    const tray = [shown(REMINDER_ID_FIRST, 'u1', slot(60, 3)), shown(REMINDER_ID_FIRST + 1, 'u1', slot(5, 4))]
    const { run, queueReceipt } = setup(tray)
    await run()
    expect(queueReceipt.mock.calls).toEqual([
      [{ kind: 'delivered', at: new Date(slot(60, 3).slotAt), ownerId: 'u1', slotAt: slot(60, 3).slotAt, triggerDueAt: slot(60, 3).triggerDueAt, total: 3, decks: slot(60, 3).decks }],
      [{ kind: 'delivered', at: new Date(slot(5, 4).slotAt), ownerId: 'u1', slotAt: slot(5, 4).slotAt, triggerDueAt: slot(5, 4).triggerDueAt, total: 4, decks: slot(5, 4).decks }],
    ])
    await run()
    expect(queueReceipt).toHaveBeenCalledTimes(2)
  })

  it('leaves only the newest reminder of the account in the tray: it counts every card due before it', async () => {
    const tray = [shown(REMINDER_ID_FIRST + 2, 'u1', slot(5, 4)), shown(REMINDER_ID_FIRST, 'u1', slot(120, 2)), shown(REMINDER_ID_FIRST + 1, 'u1', slot(60, 3))]
    const { run, removed } = setup(tray)
    await run()
    expect(removed).toEqual([[REMINDER_ID_FIRST, REMINDER_ID_FIRST + 1]])
  })

  it('never reports nor removes a reminder of another account, one without owner, or another notification', async () => {
    const tray = [shown(REMINDER_ID_FIRST, 'u2', slot(60, 3)), shown(REMINDER_ID_FIRST + 1, undefined, slot(120, 2)), { id: 42, extra: { kind: 'srs-reminder', ownerId: 'u1', slotAt: '1' } }]
    const { run, removed, queueReceipt } = setup(tray)
    await run()
    expect(queueReceipt).not.toHaveBeenCalled()
    expect(removed).toEqual([])
  })

  it('still reports a reminder whose slot is no longer stored, without the card count', async () => {
    const lost = slot(400, 9)
    const { run, queueReceipt } = setup([shown(REMINDER_ID_FIRST, 'u1', lost)])
    await run()
    expect(queueReceipt).toHaveBeenCalledExactlyOnceWith({ kind: 'delivered', at: new Date(lost.slotAt), ownerId: 'u1', slotAt: lost.slotAt, triggerDueAt: lost.triggerDueAt })
  })
})

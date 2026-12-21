import { describe, expect, it, vi } from 'vitest'

import type { NotificationPermission } from '@/infrastructure/capacitor/local-notifications'

import { createReminderDeviceState, type StateStorage } from './reminder-device-state'
import { REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS, startReminderLifecycle } from './reminder-lifecycle'

function memoryStorage(): StateStorage {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

function setup(options: { permission?: NotificationPermission; completed?: boolean } = {}) {
  const listeners = { active: [] as ((active: boolean) => void)[], source: [] as (() => void)[], session: [] as (() => void)[], interaction: [] as (() => void)[] }
  const replanner = { replan: vi.fn(async () => undefined), reconcileTray: vi.fn(async () => undefined), cancel: vi.fn(async () => undefined), dispose: vi.fn() }
  const timers: { run: () => void; at: number; cancelled: boolean }[] = []
  const deviceState = createReminderDeviceState(memoryStorage())
  const state = { permission: options.permission ?? 'prompt', completed: options.completed ?? false }
  const requestPermission = vi.fn(async () => {
    state.permission = 'granted'
    return state.permission
  })
  let clock = new Date('2026-11-14T10:00:00Z')
  const add = <T,>(list: T[], listener: T) => {
    list.push(listener)
    return () => void list.splice(list.indexOf(listener), 1)
  }
  const stop = startReminderLifecycle({
    replanner,
    deviceState,
    onActiveChange: (listener) => add(listeners.active, listener),
    onSourceChange: (listener) => add(listeners.source, listener),
    onSessionChange: (listener) => add(listeners.session, listener),
    onInteraction: (listener) => add(listeners.interaction, listener),
    setTimer: (run, delayMs) => {
      const timer = { run, at: clock.getTime() + delayMs, cancelled: false }
      timers.push(timer)
      return () => void (timer.cancelled = true)
    },
    hasCompletedSession: async () => state.completed,
    permission: async () => state.permission,
    requestPermission,
    now: () => clock,
    logger: { warn: vi.fn() },
  })
  return {
    replanner,
    deviceState,
    requestPermission,
    state,
    stop,
    tick: (ms: number) => {
      clock = new Date(clock.getTime() + ms)
      for (const timer of timers.splice(0)) {
        if (timer.cancelled) continue
        if (timer.at <= clock.getTime()) timer.run()
        else timers.push(timer)
      }
    },
    interact: () => listeners.interaction.forEach((listener) => listener()),
    background: () => listeners.active.forEach((listener) => listener(false)),
    foreground: () => listeners.active.forEach((listener) => listener(true)),
    dataChanged: () => listeners.source.forEach((listener) => listener()),
    sessionChanged: () => listeners.session.forEach((listener) => listener()),
    flush: () => new Promise((resolve) => setTimeout(resolve, 0)),
  }
}

describe('reminder lifecycle', () => {
  it('keeps what was pending, records the visit and re-plans from five minutes after it when the app starts (M41 3.4)', () => {
    const app = setup()
    expect(app.replanner.cancel).not.toHaveBeenCalled()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:00:00Z'))
    expect(app.replanner.replan).toHaveBeenCalledTimes(1)
  })

  it('re-plans on going to the background and again on returning, without cancelling', () => {
    const app = setup()
    app.background()
    expect(app.replanner.replan).toHaveBeenCalledTimes(2)
    app.tick(60_000)
    app.foreground()
    expect(app.replanner.replan).toHaveBeenCalledTimes(3)
    expect(app.replanner.cancel).not.toHaveBeenCalled()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:01:00Z'))
  })

  it('folds answers given in the app into one re-plan after a quiet spell, so a killed app still has a fresh plan', () => {
    const app = setup()
    for (let answer = 0; answer < 10; answer += 1) {
      app.dataChanged()
      app.tick(1_000)
    }
    expect(app.replanner.replan).toHaveBeenCalledTimes(1)
    app.tick(REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS)
    expect(app.replanner.replan).toHaveBeenCalledTimes(2)
  })

  it('re-plans at once when data lands while the app is in the background, and drops a pending fold', () => {
    const app = setup()
    app.dataChanged()
    app.background()
    app.dataChanged()
    expect(app.replanner.replan).toHaveBeenCalledTimes(3)
    app.tick(REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS)
    expect(app.replanner.replan).toHaveBeenCalledTimes(3)
  })

  it('moves the visit with interaction at most every two minutes, and re-plans only when the earliest slot falls inside the active span', () => {
    const app = setup()
    app.deviceState.recordScheduled(
      [{ slotAt: new Date('2026-11-14T10:20:00Z').getTime(), triggerDueAt: new Date('2026-11-14T10:00:00Z').getTime(), total: 1, decks: [] }],
      new Date('2026-11-14T10:00:00Z'),
      'u1',
    )
    app.tick(60_000)
    app.interact()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:00:00Z'))
    app.tick(60_000)
    app.interact()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:02:00Z'))
    expect(app.replanner.replan).toHaveBeenCalledTimes(1)
    app.tick(14 * 60_000)
    app.interact()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:16:00Z'))
    expect(app.replanner.replan).toHaveBeenCalledTimes(2)
  })

  it('asks for the notification permission once, after the first completed session', async () => {
    const app = setup()
    await app.flush()
    expect(app.requestPermission).not.toHaveBeenCalled()
    expect(app.deviceState.read().permissionAsked).toBe(false)

    app.state.completed = true
    app.sessionChanged()
    await app.flush()
    expect(app.requestPermission).toHaveBeenCalledTimes(1)

    app.state.permission = 'prompt'
    app.sessionChanged()
    await app.flush()
    expect(app.requestPermission).toHaveBeenCalledTimes(1)
  })

  it('does not ask when the permission was already decided, and never asks later', async () => {
    const app = setup({ permission: 'denied', completed: true })
    await app.flush()
    expect(app.requestPermission).not.toHaveBeenCalled()
    expect(app.deviceState.read().permissionAsked).toBe(true)
  })

  it('stops listening when stopped', () => {
    const app = setup()
    app.dataChanged()
    app.stop()
    app.background()
    app.dataChanged()
    app.interact()
    app.tick(REMINDER_ACTIVE_REPLAN_DEBOUNCE_MS)
    expect(app.replanner.replan).toHaveBeenCalledTimes(1)
    expect(app.replanner.dispose).toHaveBeenCalledOnce()
  })

  it('records an interaction when the stored visit lies in the future (clock set back)', () => {
    const app = setup()
    app.deviceState.recordVisit(new Date('2026-11-15T10:00:00Z'))
    app.interact()
    expect(app.deviceState.read().lastVisitAt).toEqual(new Date('2026-11-14T10:00:00Z'))
  })
})

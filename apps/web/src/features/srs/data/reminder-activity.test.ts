import { describe, expect, it, vi } from 'vitest'

import { REMINDER_ACTIVITY_THROTTLE_MS, startReminderActivity } from './reminder-activity'

function memoryStorage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) }
}

function setup(overrides: { online?: boolean; ownerId?: string; storage?: ReturnType<typeof memoryStorage> } = {}) {
  let interact: () => void = () => {}
  const state = { now: 1_000_000, online: overrides.online ?? true }
  const touch = vi.fn(async (_timeZone: string) => undefined)
  const logger = { warn: vi.fn() }
  const storage = overrides.storage ?? memoryStorage()
  const stop = startReminderActivity({
    ownerId: overrides.ownerId ?? 'u1',
    touch,
    storage,
    now: () => state.now,
    isOnline: () => state.online,
    timeZone: () => 'Asia/Ho_Chi_Minh',
    onInteraction: (listener) => ((interact = listener), () => (interact = () => {})),
    logger,
  })
  return { state, touch, logger, storage, stop, interact: () => interact() }
}

describe('startReminderActivity', () => {
  it('tells the server about a real interaction, with the device time zone', async () => {
    const run = setup()
    run.interact()
    await vi.waitFor(() => expect(run.touch).toHaveBeenCalledExactlyOnceWith('Asia/Ho_Chi_Minh'))
  })

  it('sends at most one touch every two minutes, also across tabs of the same account', async () => {
    const storage = memoryStorage()
    const first = setup({ storage })
    const second = setup({ storage })
    first.interact()
    second.interact()
    first.interact()
    await vi.waitFor(() => expect(first.touch).toHaveBeenCalledTimes(1))
    expect(second.touch).not.toHaveBeenCalled()
    first.state.now += REMINDER_ACTIVITY_THROTTLE_MS
    first.interact()
    await vi.waitFor(() => expect(first.touch).toHaveBeenCalledTimes(2))
    expect(REMINDER_ACTIVITY_THROTTLE_MS).toBe(120_000)
  })

  it('throttles each account on its own', async () => {
    const storage = memoryStorage()
    const a = setup({ storage, ownerId: 'a' })
    const b = setup({ storage, ownerId: 'b' })
    a.interact()
    b.interact()
    await vi.waitFor(() => expect(b.touch).toHaveBeenCalledTimes(1))
    expect(a.touch).toHaveBeenCalledTimes(1)
  })

  it('does nothing offline and keeps nothing for later', async () => {
    const run = setup({ online: false })
    run.interact()
    run.state.online = true
    await Promise.resolve()
    expect(run.touch).not.toHaveBeenCalled()
    run.interact()
    await vi.waitFor(() => expect(run.touch).toHaveBeenCalledTimes(1))
  })

  it('lets the next interaction try again after a failed touch', async () => {
    const run = setup()
    run.touch.mockRejectedValueOnce(new Error('network'))
    run.interact()
    await vi.waitFor(() => expect(run.logger.warn).toHaveBeenCalledTimes(1))
    run.interact()
    await vi.waitFor(() => expect(run.touch).toHaveBeenCalledTimes(2))
  })

  it('stops listening when stopped', async () => {
    const run = setup()
    run.stop()
    run.interact()
    await Promise.resolve()
    expect(run.touch).not.toHaveBeenCalled()
  })
})

import { describe, expect, it, vi } from 'vitest'

import { createNotificationIntentBuffer, type NotificationIntentInput } from './notification-intent-buffer'
import { drainNotificationIntents, startNotificationIntentRunner } from './notification-intent-processor'

function setup(inputs: NotificationIntentInput[]) {
  const buffer = createNotificationIntentBuffer({ storage: null, now: () => 0 })
  for (const input of inputs) buffer.push(input)
  const recordOpened = vi.fn(async () => undefined)
  const navigate = vi.fn(async () => undefined)
  const logger = { warn: vi.fn() }
  return { buffer, recordOpened, navigate, logger }
}

describe('drainNotificationIntents', () => {
  it('records the Opened receipt of a reminder before opening its destination', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'u1', slotAt: 2, triggerDueAt: 1 }])
    const order: string[] = []
    deps.recordOpened.mockImplementation(async () => void order.push('receipt'))
    deps.navigate.mockImplementation(async () => void order.push('navigate'))
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1' })).toBe('done')
    expect(deps.recordOpened).toHaveBeenCalledWith(expect.objectContaining({ ownerId: 'u1', slotAt: 2, triggerDueAt: 1 }))
    expect(deps.navigate).toHaveBeenCalledWith('/study')
    expect(order).toEqual(['receipt', 'navigate'])
    expect(deps.buffer.claim()).toBeNull()
  })

  it('opens a push destination without a receipt', async () => {
    const deps = setup([{ kind: 'push', destination: '/help/chat' }])
    await drainNotificationIntents({ ...deps, ownerId: 'u1' })
    expect(deps.recordOpened).not.toHaveBeenCalled()
    expect(deps.navigate).toHaveBeenCalledExactlyOnceWith('/help/chat')
  })

  it('drops a reminder that belongs to another account: no receipt, no navigation', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'someone-else' }])
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1' })).toBe('done')
    expect(deps.recordOpened).not.toHaveBeenCalled()
    expect(deps.navigate).not.toHaveBeenCalled()
    expect(deps.buffer.claim()).toBeNull()
  })

  it('opens the reminder once even when its receipt cannot be written, then retries only the receipt', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', notificationId: 'n1' }])
    const progress = new Map()
    deps.recordOpened.mockRejectedValue(new Error('database closed'))
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('retry')
    expect(deps.navigate).toHaveBeenCalledExactlyOnceWith('/study')
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('retry')
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('retry')
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('done')
    expect(deps.recordOpened).toHaveBeenCalledTimes(3)
    expect(deps.navigate).toHaveBeenCalledTimes(1)
    expect(deps.logger.warn).toHaveBeenCalledTimes(3)
  })

  it('writes the receipt once when only the navigation failed', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', notificationId: 'n1' }])
    const progress = new Map()
    deps.navigate.mockRejectedValueOnce(new Error('router busy'))
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('retry')
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })).toBe('done')
    expect(deps.recordOpened).toHaveBeenCalledTimes(1)
    expect(deps.navigate).toHaveBeenCalledTimes(2)
    expect(deps.buffer.claim()).toBeNull()
  })

  it('handles every queued intent in one pass', async () => {
    const deps = setup([
      { kind: 'reminder', destination: '/study', notificationId: 'n1' },
      { kind: 'push', destination: '/help/chat' },
    ])
    await drainNotificationIntents({ ...deps, ownerId: 'u1' })
    expect(deps.navigate.mock.calls).toEqual([['/study'], ['/help/chat']])
  })
})

describe('startNotificationIntentRunner', () => {
  it('handles queued intents at once, new ones when they arrive, and retries a failure later', async () => {
    const deps = setup([{ kind: 'push', destination: '/help/chat' }])
    const retries: (() => void)[] = []
    const stop = startNotificationIntentRunner({ ...deps, ownerId: 'u1', schedule: (run) => (retries.push(run), () => undefined) })
    await vi.waitFor(() => expect(deps.navigate).toHaveBeenCalledWith('/help/chat'))
    deps.navigate.mockRejectedValueOnce(new Error('router busy'))
    deps.buffer.push({ kind: 'reminder', destination: '/study', notificationId: 'n1' })
    await vi.waitFor(() => expect(retries).toHaveLength(1))
    retries[0]?.()
    await vi.waitFor(() => expect(deps.navigate).toHaveBeenLastCalledWith('/study'))
    expect(deps.navigate).toHaveBeenCalledTimes(3)
    stop()
    deps.buffer.push({ kind: 'push', destination: '/help/chat' })
    await Promise.resolve()
    expect(deps.navigate).toHaveBeenCalledTimes(3)
  })
})

describe('drainNotificationIntents when the runner stopped', () => {
  it('claims nothing once inactive, so an old account never handles a new tap', async () => {
    const deps = setup([{ kind: 'push', destination: '/help/chat' }])
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', active: () => false })).toBe('done')
    expect(deps.navigate).not.toHaveBeenCalled()
    expect(deps.buffer.claim()).not.toBeNull()
  })

  it('does not open the destination when the runner stops while the receipt is written, and leaves the intent pending', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'u1', slotAt: 2, triggerDueAt: 1 }])
    const state = { active: true }
    const receipt = { resolve: (_value: undefined) => {} }
    deps.recordOpened.mockReturnValue(new Promise<undefined>((resolve) => (receipt.resolve = resolve)))
    const drained = drainNotificationIntents({ ...deps, ownerId: 'u1', active: () => state.active })
    state.active = false
    receipt.resolve(undefined)
    expect(await drained).toBe('done')
    expect(deps.navigate).not.toHaveBeenCalled()
    expect(deps.buffer.claim()).not.toBeNull()
  })
})

describe('startNotificationIntentRunner when it is restarted while a receipt is written (M41-06)', () => {
  function deferredReceipt(deps: ReturnType<typeof setup>) {
    const receipt = { resolve: (_value: undefined) => {} }
    deps.recordOpened.mockReturnValueOnce(new Promise<undefined>((resolve) => (receipt.resolve = resolve)))
    return receipt
  }

  it('lets the new runner of the same account open the reminder once, without a second receipt', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'u1', slotAt: 2, triggerDueAt: 1 }])
    const progress = new Map()
    const schedule = () => () => undefined
    const receipt = deferredReceipt(deps)
    const stopA = startNotificationIntentRunner({ ...deps, ownerId: 'u1', progress, schedule })
    await vi.waitFor(() => expect(deps.recordOpened).toHaveBeenCalledTimes(1))
    stopA()
    const stopB = startNotificationIntentRunner({ ...deps, ownerId: 'u1', progress, schedule })
    receipt.resolve(undefined)
    await vi.waitFor(() => expect(deps.navigate).toHaveBeenCalledExactlyOnceWith('/study'))
    expect(deps.recordOpened).toHaveBeenCalledTimes(1)
    expect(deps.buffer.claim()).toBeNull()
    stopB()
  })

  it('lets the runner of another account drop the reminder without opening it', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'u1', slotAt: 2, triggerDueAt: 1 }])
    const progress = new Map()
    const schedule = () => () => undefined
    const receipt = deferredReceipt(deps)
    const stopA = startNotificationIntentRunner({ ...deps, ownerId: 'u1', progress, schedule })
    await vi.waitFor(() => expect(deps.recordOpened).toHaveBeenCalledTimes(1))
    stopA()
    const complete = vi.spyOn(deps.buffer, 'complete')
    const stopB = startNotificationIntentRunner({ ...deps, ownerId: 'u2', progress, schedule })
    receipt.resolve(undefined)
    await vi.waitFor(() => expect(complete).toHaveBeenCalledTimes(1))
    expect(deps.buffer.claim()).toBeNull()
    expect(deps.navigate).not.toHaveBeenCalled()
    expect(progress.size).toBe(0)
    stopB()
  })
})

describe('drainNotificationIntents edge cases of the shared progress (M41-08, M41-09)', () => {
  it('hands the intent over when the runner stopped while a failing navigation was awaited', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', ownerId: 'u1' }])
    const state = { active: true }
    const handOver = vi.spyOn(deps.buffer, 'handOver')
    deps.navigate.mockImplementationOnce(async () => {
      state.active = false
      throw new Error('router unmounted')
    })
    expect(await drainNotificationIntents({ ...deps, ownerId: 'u1', active: () => state.active })).toBe('done')
    expect(handOver).toHaveBeenCalledTimes(1)
  })

  it('forgets the progress of an intent the buffer dropped after its last attempt', async () => {
    const deps = setup([{ kind: 'reminder', destination: '/study', notificationId: 'n1' }])
    const progress = new Map()
    deps.recordOpened.mockRejectedValue(new Error('database closed'))
    for (let round = 0; round < 3; round += 1) await drainNotificationIntents({ ...deps, ownerId: 'u1', progress })
    expect(deps.buffer.claim()).toBeNull()
    expect(progress.size).toBe(0)
  })
})

import { describe, expect, it } from 'vitest'

import { acquireExclusiveLock } from './exclusive-lock'

function fakeLocks(): LockManager {
  const holders = new Map<string, { abort: () => void }>()
  const request = (name: string, options: LockOptions, callback: (lock: Lock | null) => unknown): Promise<unknown> => {
    const current = holders.get(name)
    if (current !== undefined && options.ifAvailable === true) return Promise.resolve(callback(null))
    if (current !== undefined && options.steal === true) {
      holders.delete(name)
      current.abort()
    }
    return new Promise((resolve, reject) => {
      const held = Promise.resolve(callback({ name, mode: 'exclusive' } as Lock))
      holders.set(name, { abort: () => reject(new DOMException('stolen', 'AbortError')) })
      void held.then(() => {
        if (holders.get(name)?.abort !== undefined) holders.delete(name)
        resolve(undefined)
      })
    })
  }
  return { request, query: () => Promise.resolve({}) } as unknown as LockManager
}

describe('acquireExclusiveLock', () => {
  it('grants a free lock, and reports another tab holding it as null', async () => {
    const locks = fakeLocks()
    const first = await acquireExclusiveLock('learn', { locks })
    expect(first).not.toBeNull()
    expect(await acquireExclusiveLock('learn', { locks })).toBeNull()
    expect(await acquireExclusiveLock('other', { locks })).not.toBeNull()
  })

  it('frees the lock on release, so another tab can take it', async () => {
    const locks = fakeLocks()
    const first = await acquireExclusiveLock('learn', { locks })
    first?.release()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await acquireExclusiveLock('learn', { locks })).not.toBeNull()
  })

  it('steals the lock: the former holder is told it lost it, the new one is granted', async () => {
    const locks = fakeLocks()
    const first = await acquireExclusiveLock('learn', { locks })
    let lost = false
    void first?.lost.then(() => (lost = true))
    const second = await acquireExclusiveLock('learn', { locks, steal: true })
    expect(second).not.toBeNull()
    await Promise.resolve()
    await Promise.resolve()
    expect(lost).toBe(true)
    let secondLost = false
    void second?.lost.then(() => (secondLost = true))
    await Promise.resolve()
    expect(secondLost).toBe(false)
  })

  it('does not report a released lock as lost', async () => {
    const locks = fakeLocks()
    const first = await acquireExclusiveLock('learn', { locks })
    let lost = false
    void first?.lost.then(() => (lost = true))
    first?.release()
    first?.release()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(lost).toBe(false)
  })

  it('grants a lock that is never lost when the browser has no Web Locks (AC-M8)', async () => {
    const lock = await acquireExclusiveLock('learn', { locks: undefined })
    expect(lock).not.toBeNull()
    expect(() => lock?.release()).not.toThrow()
    expect(await acquireExclusiveLock('learn', { locks: undefined })).not.toBeNull()
  })

  it('treats a failing Web Locks API as unsupported instead of throwing', async () => {
    const locks = { request: () => Promise.reject(new DOMException('insecure', 'SecurityError')) } as unknown as LockManager
    expect(await acquireExclusiveLock('learn', { locks })).not.toBeNull()
    const throwing = {
      request: () => {
        throw new TypeError('nope')
      },
    } as unknown as LockManager
    expect(await acquireExclusiveLock('learn', { locks: throwing })).not.toBeNull()
  })
})

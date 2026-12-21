import { afterEach, describe, expect, it, vi } from 'vitest'

import { describeWebLocks } from './describe-web-locks'

afterEach(() => vi.unstubAllGlobals())

const withLocks = (locks: unknown) => vi.stubGlobal('navigator', { locks })

describe('describeWebLocks', () => {
  it('lists the held and the pending locks by name', async () => {
    withLocks({ query: async () => ({ held: [{ name: 'sync-a' }, { name: 'lock-db' }], pending: [{ name: 'sync-a' }] }) })
    expect(await describeWebLocks()).toBe('locks held=[sync-a,lock-db] pending=[sync-a]')
  })

  it('says so when the browser has no Web Locks, and when the query fails', async () => {
    withLocks(undefined)
    expect(await describeWebLocks()).toBe('locks=unsupported')
    withLocks({ query: async () => Promise.reject(new Error('nope')) })
    expect(await describeWebLocks()).toBe('locks=query-failed')
  })

  it('keeps the line short', async () => {
    withLocks({ query: async () => ({ held: [{ name: 'x'.repeat(1_000) }], pending: [] }) })
    expect((await describeWebLocks()).length).toBe(400)
  })
})

import { describe, expect, it } from 'vitest'

import type { AppSyncState } from '../providers/sync-context'

import { syncStatusOf } from './sync-status-of'

const ready = (cloudSync: boolean) => ({ status: 'ready', cloudSync }) as unknown as AppSyncState

describe('syncStatusOf', () => {
  it('has no status while nobody is signed in, and syncs while the database opens', () => {
    expect(syncStatusOf({ status: 'idle' }, null, true)).toBeUndefined()
    expect(syncStatusOf({ status: 'starting' }, null, true)).toBe('syncing')
    expect(syncStatusOf({ status: 'failed' }, null, true)).toBe('error')
  })

  it('is local-only when cloud sync is off', () => {
    expect(syncStatusOf(ready(false), 'synced', false)).toBe('localOnly')
  })

  it('follows the PowerSync phase, a connection being opened counting as syncing', () => {
    expect(syncStatusOf(ready(true), null, true)).toBe('syncing')
    expect(syncStatusOf(ready(true), 'connecting', true)).toBe('syncing')
    expect(syncStatusOf(ready(true), 'synced', true)).toBe('synced')
    expect(syncStatusOf(ready(true), 'error', true)).toBe('error')
  })

  it('is offline without a network unless nothing waits', () => {
    expect(syncStatusOf(ready(true), 'syncing', false)).toBe('offline')
    expect(syncStatusOf(ready(true), 'error', false)).toBe('offline')
    expect(syncStatusOf(ready(true), 'synced', false)).toBe('synced')
  })
})

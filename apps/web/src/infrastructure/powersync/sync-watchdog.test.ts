import { describe, expect, it } from 'vitest'

import type { SyncPhase } from './sync-snapshot'
import { createSyncWatchdog, type WatchdogAction } from './sync-watchdog'

const input = (phase: SyncPhase, overrides: { connectionFailed?: boolean; rejected?: boolean; online?: boolean } = {}) => ({
  phase,
  connectionFailed: false,
  rejected: false,
  online: true,
  ...overrides,
})

function failedAttempt(watchdog: ReturnType<typeof createSyncWatchdog>): WatchdogAction[] {
  return [watchdog.next(input('connecting')), watchdog.next(input('error')), watchdog.next(input('offline', { connectionFailed: true }))]
}

describe('createSyncWatchdog', () => {
  it('asks for one clean reconnect after 3 failed attempts, and counts an attempt once', () => {
    const watchdog = createSyncWatchdog()
    expect(failedAttempt(watchdog)).toEqual(['none', 'none', 'none'])
    expect(failedAttempt(watchdog)).toEqual(['none', 'none', 'none'])
    expect(failedAttempt(watchdog)).toEqual(['none', 'reconnect', 'none'])
    expect(failedAttempt(watchdog)).toEqual(['none', 'none', 'none'])
  })

  it('suggests a reload after 6 failed attempts, once', () => {
    const watchdog = createSyncWatchdog()
    const actions = Array.from({ length: 8 }, () => failedAttempt(watchdog).find((action) => action !== 'none') ?? 'none')
    expect(actions).toEqual(['none', 'none', 'reconnect', 'none', 'none', 'suggestReload', 'none', 'none'])
  })

  it('starts again after a synced phase', () => {
    const watchdog = createSyncWatchdog()
    failedAttempt(watchdog)
    failedAttempt(watchdog)
    watchdog.next(input('synced'))
    failedAttempt(watchdog)
    failedAttempt(watchdog)
    expect(failedAttempt(watchdog)).toEqual(['none', 'reconnect', 'none'])
  })

  it('does not count a phone that is offline, nor a change the server refused', () => {
    const watchdog = createSyncWatchdog({ reconnectAfter: 1 })
    expect(watchdog.next(input('error', { online: false }))).toBe('none')
    expect(watchdog.next(input('offline', { connectionFailed: true, online: false }))).toBe('none')
    expect(watchdog.next(input('error', { rejected: true }))).toBe('none')
    expect(watchdog.next(input('error'))).toBe('reconnect')
  })

  it('does not count a plain offline phase without a reason (nothing was tried yet)', () => {
    const watchdog = createSyncWatchdog({ reconnectAfter: 1 })
    expect(watchdog.next(input('offline'))).toBe('none')
    expect(watchdog.next(input('connecting'))).toBe('none')
  })
})

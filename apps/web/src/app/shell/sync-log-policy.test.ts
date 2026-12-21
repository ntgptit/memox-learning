import { describe, expect, it } from 'vitest'

import { decideSyncLog, INITIAL_SYNC_LOG_MEMORY, SUCCESS_REPORT_INTERVAL_MS, type SyncLogMemory } from './sync-log-policy'

const synced = { phase: 'synced', connectionError: null, errorDetail: null } as const
const at = (now: number, uploaded = false, pageWasHidden = false) => ({ now, uploaded, pageWasHidden })

describe('decideSyncLog', () => {
  it('writes the first success of the page', () => {
    const { decision, memory } = decideSyncLog(INITIAL_SYNC_LOG_MEMORY, synced, at(1000))
    expect(decision.kind).toBe('success')
    expect(memory.lastSuccessAt).toBe(1000)
  })

  it('then writes at most one success every five minutes, and only after an upload', () => {
    const memory: SyncLogMemory = { lastSuccessAt: 0, troubleSinceSuccess: false, lastFailureKey: null }
    expect(decideSyncLog(memory, synced, at(SUCCESS_REPORT_INTERVAL_MS - 1, true)).decision.kind).toBe('none')
    expect(decideSyncLog(memory, synced, at(SUCCESS_REPORT_INTERVAL_MS, false)).decision.kind).toBe('none')
    expect(decideSyncLog(memory, synced, at(SUCCESS_REPORT_INTERVAL_MS, true)).decision.kind).toBe('success')
  })

  it('writes the first success after trouble or after the page was hidden', () => {
    let memory: SyncLogMemory = { lastSuccessAt: 0, troubleSinceSuccess: false, lastFailureKey: null }
    memory = decideSyncLog(memory, { phase: 'offline', connectionError: null, errorDetail: null }, at(10)).memory
    expect(decideSyncLog(memory, synced, at(20)).decision.kind).toBe('success')
    const calm: SyncLogMemory = { lastSuccessAt: 0, troubleSinceSuccess: false, lastFailureKey: null }
    expect(decideSyncLog(calm, synced, at(20, false, true)).decision.kind).toBe('success')
  })

  it('writes a connection failure and a failure while connected once per exception', () => {
    const offline = { phase: 'offline', connectionError: 'Failed to fetch', errorDetail: 'TypeError: Failed to fetch' } as const
    const first = decideSyncLog(INITIAL_SYNC_LOG_MEMORY, offline, at(1))
    expect(first.decision).toEqual({ kind: 'failure', message: 'sync connection failed', detail: 'TypeError: Failed to fetch' })
    expect(decideSyncLog(first.memory, offline, at(2)).decision.kind).toBe('none')

    const broken = { phase: 'error', connectionError: null, errorDetail: 'Error: 500' } as const
    expect(decideSyncLog(first.memory, broken, at(3)).decision).toEqual({ kind: 'failure', message: 'sync failed while connected', detail: 'Error: 500' })
  })

  it('writes nothing for an offline phase PowerSync reports no failure for', () => {
    expect(decideSyncLog(INITIAL_SYNC_LOG_MEMORY, { phase: 'offline', connectionError: null, errorDetail: null }, at(1)).decision.kind).toBe('none')
  })
})

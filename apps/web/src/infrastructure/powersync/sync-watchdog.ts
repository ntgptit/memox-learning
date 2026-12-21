import type { SyncPhase } from './sync-snapshot'

export type WatchdogAction = 'none' | 'reconnect' | 'suggestReload'

export interface WatchdogInput {
  phase: SyncPhase
  connectionFailed: boolean
  rejected: boolean
  online: boolean
}

export interface SyncWatchdogOptions {
  reconnectAfter?: number
  suggestReloadAfter?: number
}

export function createSyncWatchdog({ reconnectAfter = 3, suggestReloadAfter = 6 }: SyncWatchdogOptions = {}) {
  let failures = 0
  let inFailure = false

  return {
    next({ phase, connectionFailed, rejected, online }: WatchdogInput): WatchdogAction {
      if (phase === 'synced') {
        failures = 0
        inFailure = false
        return 'none'
      }
      const failing = online && !rejected && (phase === 'error' || connectionFailed)
      if (!failing) {
        inFailure = false
        return 'none'
      }
      if (inFailure) return 'none'
      inFailure = true
      failures += 1
      if (failures === reconnectAfter) return 'reconnect'
      if (failures === suggestReloadAfter) return 'suggestReload'
      return 'none'
    },
  }
}

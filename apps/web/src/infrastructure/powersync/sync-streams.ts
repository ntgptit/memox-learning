import { usePowerSyncOrNull } from '@powersync/react'
import { useMemo } from 'react'

export interface SyncStreams {
  fetch(name: string, parameters: Record<string, string>, ttlSeconds: number, signal?: AbortSignal): Promise<void>
  evict(name: string, parameters: Record<string, string>): Promise<void>
}

export function useSyncStreams(): SyncStreams | null {
  const database = usePowerSyncOrNull()
  return useMemo((): SyncStreams | null => {
    if (database === null) return null
    return {
      async fetch(name, parameters, ttlSeconds, signal) {
        const subscription = await database.syncStream(name, parameters).subscribe({ ttl: ttlSeconds })
        try {
          await subscription.waitForFirstSync(signal)
        } finally {
          subscription.unsubscribe()
        }
      },
      async evict(name, parameters) {
        await database.syncStream(name, parameters).unsubscribeAll()
      },
    }
  }, [database])
}

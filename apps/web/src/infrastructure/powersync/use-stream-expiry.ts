import { usePowerSyncOrNull } from '@powersync/react'
import { useCallback, useSyncExternalStore } from 'react'

export type StreamExpiryJudge<T extends boolean | number | string | null | undefined> = (expiresAtMs: number | null | undefined, nowMs: number) => T

export function useStreamExpiry<T extends boolean | number | string | null | undefined>(name: string, parameters: Record<string, string> | null, judge: StreamExpiryJudge<T>): T {
  const database = usePowerSyncOrNull()
  const subscribe = useCallback((onChange: () => void) => (database === null ? () => {} : database.registerListener({ statusChanged: onChange })), [database])
  const key = parameters === null ? null : JSON.stringify(parameters)
  const read = (): T => {
    if (database === null || key === null) return judge(undefined, Date.now())
    const stream = database.currentStatus.forStream({ name, parameters: JSON.parse(key) as Record<string, string> })
    return judge(stream === undefined ? undefined : (stream.subscription.expiresAt?.getTime() ?? null), Date.now())
  }
  return useSyncExternalStore(subscribe, read, read)
}

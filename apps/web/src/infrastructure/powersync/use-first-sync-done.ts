import { usePowerSyncOrNull } from '@powersync/react'
import { useCallback, useSyncExternalStore } from 'react'

export function useFirstSyncDone(): boolean {
  const database = usePowerSyncOrNull()
  const subscribe = useCallback((onChange: () => void) => (database === null ? () => {} : database.registerListener({ statusChanged: onChange })), [database])
  const read = () => database === null || database.currentStatus.hasSynced === true
  return useSyncExternalStore(subscribe, read, read)
}

import type { PowerSyncDatabase } from '@powersync/web'
import { createContext, useContext } from 'react'

export type AppSyncState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'ready'; database: PowerSyncDatabase; cloudSync: boolean; reconnect: () => Promise<void> }
  | { status: 'failed' }

export interface AppSyncContextValue {
  state: AppSyncState
  pendingChangeCount(): Promise<number>
  signOut(): Promise<void>
}

export const AppSyncContext = createContext<AppSyncContextValue | undefined>(undefined)

export function useAppSync(): AppSyncContextValue {
  const value = useContext(AppSyncContext)
  if (value === undefined) throw new Error('useAppSync must be used inside <AppSyncProvider>')
  return value
}

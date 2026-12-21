import { usePowerSyncOrNull } from '@powersync/react'

import type { TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

export type LocalDatabase = SqlDatabase & TableChangeSource

export function useLocalDatabase(): LocalDatabase | null {
  return usePowerSyncOrNull() satisfies LocalDatabase | null
}

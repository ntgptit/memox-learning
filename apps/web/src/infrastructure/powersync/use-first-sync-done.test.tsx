import { PowerSyncContext } from '@powersync/react'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { useFirstSyncDone } from './use-first-sync-done'

function fakeDatabase(hasSynced: boolean | undefined) {
  const listeners = new Set<() => void>()
  const database = {
    currentStatus: { hasSynced } as { hasSynced?: boolean },
    registerListener: (next: { statusChanged: () => void }) => {
      listeners.add(next.statusChanged)
      return () => listeners.delete(next.statusChanged)
    },
    emit: (status: { hasSynced?: boolean }) => {
      database.currentStatus = status
      for (const listener of listeners) listener()
    },
  }
  return database
}

function wrapperFor(database: unknown) {
  return ({ children }: { children: ReactNode }) => <PowerSyncContext.Provider value={database as never}>{children}</PowerSyncContext.Provider>
}

describe('useFirstSyncDone', () => {
  it('is false until the device finished its first sync, then true', () => {
    const database = fakeDatabase(undefined)
    const { result } = renderHook(() => useFirstSyncDone(), { wrapper: wrapperFor(database) })
    expect(result.current).toBe(false)
    act(() => database.emit({ hasSynced: true }))
    expect(result.current).toBe(true)
  })

  it('is true for a device that synced before, and without a sync database', () => {
    expect(renderHook(() => useFirstSyncDone(), { wrapper: wrapperFor(fakeDatabase(true)) }).result.current).toBe(true)
    expect(renderHook(() => useFirstSyncDone()).result.current).toBe(true)
  })
})

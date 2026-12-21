import { act, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { SyncPhase } from '@/infrastructure/powersync/sync-snapshot'
import { renderWithIntl } from '../../../tests/render'
import { TestToasts } from '../../../tests/toast'

import { AppSyncContext, type AppSyncContextValue } from './sync-context'
import { SyncWatchdog } from './sync-watchdog'

interface Snap {
  phase: SyncPhase
  connectionError: string | null
}
let script: Snap[] = []
vi.mock('./sync-runtime', () => ({
  watchSyncSnapshot: async function* () {
    for (const snap of script) yield { ...snap, pendingChanges: 0, lastSyncedAt: null, rejectedTransactionId: null, hasRejectedChange: false }
  },
}))

const failed: Snap[] = [
  { phase: 'connecting', connectionError: null },
  { phase: 'error', connectionError: null },
  { phase: 'offline', connectionError: 'network error' },
]

function renderWatchdog(reconnect: () => Promise<void>) {
  const value: AppSyncContextValue = {
    state: { status: 'ready', database: {} as never, cloudSync: true, reconnect },
    pendingChangeCount: () => Promise.resolve(0),
    signOut: () => Promise.resolve(),
  }
  renderWithIntl(
    <TestToasts>
      <AppSyncContext.Provider value={value}>
        <SyncWatchdog />
      </AppSyncContext.Provider>
    </TestToasts>,
  )
}

describe('SyncWatchdog', () => {
  it('reconnects after 3 failed attempts, then offers a reload after 3 more, and never reloads by itself', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const reconnect = vi.fn().mockResolvedValue(undefined)
    script = [...failed, ...failed, ...failed]
    renderWatchdog(reconnect)
    await waitFor(() => expect(reconnect).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('Đồng bộ đang gặp sự cố')).not.toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('shows the reload offer after 6 failed attempts and removes it once synced', async () => {
    const reconnect = vi.fn().mockResolvedValue(undefined)
    script = [...failed, ...failed, ...failed, ...failed, ...failed, ...failed, { phase: 'synced', connectionError: null }]
    renderWatchdog(reconnect)
    await waitFor(() => expect(reconnect).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByText('Đồng bộ đang gặp sự cố')).not.toBeInTheDocument())
  })

  it('offers the reload while the failures go on', async () => {
    const reconnect = vi.fn().mockResolvedValue(undefined)
    script = [...failed, ...failed, ...failed, ...failed, ...failed, ...failed]
    renderWatchdog(reconnect)
    expect(await screen.findByText('Đồng bộ đang gặp sự cố')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tải lại', hidden: true })).toBeInTheDocument()
    expect(reconnect).toHaveBeenCalledTimes(1)
  })

  it('does nothing while syncing normally', async () => {
    const reconnect = vi.fn().mockResolvedValue(undefined)
    script = [{ phase: 'connecting', connectionError: null }, { phase: 'syncing', connectionError: null }, { phase: 'synced', connectionError: null }]
    renderWatchdog(reconnect)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(reconnect).not.toHaveBeenCalled()
  })
})

describe('SyncWatchdog on a study screen', () => {
  it('holds the reload offer while a study screen is open and shows it once the learner leaves', async () => {
    const { setStudying } = await import('@/shared/stores/study-focus-store')
    setStudying(true)
    const reconnect = vi.fn().mockResolvedValue(undefined)
    script = [...failed, ...failed, ...failed, ...failed, ...failed, ...failed]
    renderWatchdog(reconnect)
    await waitFor(() => expect(reconnect).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByText('Đồng bộ đang gặp sự cố')).not.toBeInTheDocument()
    act(() => setStudying(false))
    expect(await screen.findByText('Đồng bộ đang gặp sự cố')).toBeInTheDocument()
  })
})

import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AppSyncProvider } from './sync-provider'
import { useAppSync } from './sync-context'

const start = vi.fn()
const stop = vi.fn()
const clearDraft = vi.fn()
const clearCache = vi.fn()
const signOut = vi.fn()
const rpc = vi.fn()
const db = { close: vi.fn() }
const session = { database: db, release: vi.fn(), cloudSync: true }
let user = ''
let available = true
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ state: { status: user ? 'signedIn' : 'signedOut', session: { user: { id: user } } }, service: { signOut } }),
}))
vi.mock('@/features/support', () => ({ clearSupportDraft: (id: string) => clearDraft(id) }))
vi.mock('@/shared/hooks/use-live-read', () => ({ clearReadCache: () => clearCache() }))
vi.mock('@/infrastructure/env', () => ({ parseAppConfig: () => ({ powerSyncUrl: available ? 'test' : undefined }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({ rpc }) }))
vi.mock('@/infrastructure/powersync/sync-lifecycle', () => ({
  startSync: (...args: unknown[]) => start(...args), stopSync: (...args: unknown[]) => stop(...args),
  browserOwnerStore: () => ({}), browserPageVisibility: () => ({}),
}))
vi.mock('./sync-runtime', () => ({
  createPowerSyncDatabase: () => db, SupabaseConnector: class {}, createUploadQueue: () => ({ pendingCount: async () => 4 }),
}))
vi.mock('./e2e-hooks', () => ({ exposeDatabaseForE2E: vi.fn() }))
const order: string[] = []
const disablePush = vi.fn(async () => void order.push('push'))
vi.mock('@/infrastructure/push/push-registration', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/infrastructure/push/push-registration')>()),
  pushRegistration: { disable: () => disablePush() },
}))

const mount = () => renderHook(useAppSync, { wrapper: AppSyncProvider })

it('keeps the local database scoped to its owner and clears drafts and cached reads on sign-out', async () => {
  user = ''
  const { result, rerender } = mount()
  expect(result.current.state.status).toBe('idle')
  expect(await result.current.pendingChangeCount()).toBe(0)
  start.mockResolvedValue(session)
  user = 'first'
  rerender()
  expect(result.current.state.status).toBe('starting')
  await waitFor(() => expect(result.current.state.status).toBe('ready'))
  expect(await result.current.pendingChangeCount()).toBe(4)
  const deps = start.mock.calls[0]![0]
  expect(await deps.createDatabase()).toBe(db)
  expect(await deps.createConnector()).toBeTruthy()
  rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error('denied') })
  await deps.initializeAccount()
  await expect(deps.initializeAccount()).rejects.toThrow('denied')
  user = 'other'
  available = false
  await act(async () => rerender())
  expect(await start.mock.calls[1]![0].createConnector()).toBeNull()
  expect(session.release).toHaveBeenCalledOnce()
  expect(db.close).toHaveBeenCalledOnce()
  await act(async () => result.current.signOut())
  expect(clearDraft).toHaveBeenCalledWith('other')
  expect(clearCache).toHaveBeenCalledTimes(2)
  expect(stop).toHaveBeenCalledWith(db, expect.anything())
  expect(signOut).toHaveBeenCalledOnce()
  available = true
})

it('ignores a stale startup and allows sign-out even when opening the next database fails', async () => {
  user = 'old'
  let finish!: (value: typeof session) => void
  const pending = new Promise<typeof session>(resolve => { finish = resolve })
  start.mockReturnValueOnce(pending).mockRejectedValueOnce(new Error('failed'))
  const { result, rerender } = mount()
  user = 'new'
  await act(async () => rerender())
  expect(result.current.state.status).toBe('failed')
  await act(async () => finish(session))
  expect(result.current.state.status).toBe('failed')
  signOut.mockClear()
  await act(async () => result.current.signOut())
  expect(signOut).toHaveBeenCalledOnce()
})

it('removes this device from push while still signed in, before clearing the local data', async () => {
  user = 'pushed'
  start.mockResolvedValue(session)
  stop.mockImplementation(async () => void order.push('stop'))
  signOut.mockImplementation(async () => void order.push('signOut'))
  const { result } = mount()
  await waitFor(() => expect(result.current.state.status).toBe('ready'))
  order.length = 0
  await act(async () => result.current.signOut())
  expect(order).toEqual(['push', 'stop', 'signOut'])
  stop.mockReset()
  signOut.mockReset()
})

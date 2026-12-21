// @vitest-environment jsdom
import type { PowerSyncBackendConnector } from '@powersync/web'
import { describe, expect, it, vi } from 'vitest'

import type { Logger } from '@/shared/logging/logger'

import { browserOwnerStore, browserPageVisibility, startSync, stopSync, type LocalOwnerStore, type PageVisibility } from './sync-lifecycle'

function fakeDatabase(calls: string[]) {
  return {
    init: vi.fn(async () => void calls.push('init')),
    connect: vi.fn(async () => void calls.push('connect')),
    disconnect: vi.fn(async () => void calls.push('disconnect')),
    disconnectAndClear: vi.fn(async () => void calls.push('clear')),
    close: vi.fn(async () => void calls.push('close')),
  }
}

function memoryOwner(initial: string | null): LocalOwnerStore & { value: string | null } {
  const store = {
    value: initial,
    read: () => store.value,
    write: (userId: string | null) => {
      store.value = userId
    },
  }
  return store
}

const silentLogger: Logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const connector = {} as PowerSyncBackendConnector

function fakeVisibility(initiallyHidden = false) {
  let hidden = initiallyHidden
  const listeners = new Set<() => void>()
  const visibility: PageVisibility = {
    hidden: () => hidden,
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return {
    visibility,
    listeners,
    set(next: boolean) {
      hidden = next
      for (const listener of listeners) listener()
    },
  }
}

function deps(options: { owner: LocalOwnerStore; connector?: PowerSyncBackendConnector | null; initializeAccount?: () => Promise<void>; visibility?: PageVisibility }) {
  const calls: string[] = []
  const database = fakeDatabase(calls)
  return {
    calls,
    database,
    deps: {
      createDatabase: () => database,
      createConnector: () => (options.connector === undefined ? connector : options.connector),
      initializeAccount: options.initializeAccount ?? (async () => void calls.push('initializeAccount')),
      owner: options.owner,
      logger: silentLogger,
      visibility: options.visibility,
    },
  }
}

describe('startSync while the page is hidden or shown', () => {
  it('disconnects when the page is hidden, to release the sync lock, and connects again when it is shown', async () => {
    const page = fakeVisibility()
    const { calls, deps: d } = deps({ owner: memoryOwner('u1'), visibility: page.visibility })
    await startSync(d, 'u1')
    calls.length = 0

    page.set(true)
    page.set(true)
    page.set(false)
    page.set(false)

    expect(calls).toEqual(['disconnect', 'connect'])
  })

  it('does not connect a page that starts hidden until it is shown', async () => {
    const page = fakeVisibility(true)
    const { calls, deps: d } = deps({ owner: memoryOwner('u1'), visibility: page.visibility })
    await startSync(d, 'u1')
    expect(calls).toEqual(['init', 'initializeAccount'])

    page.set(false)
    expect(calls).toEqual(['init', 'initializeAccount', 'connect'])
  })

  it('a reconnect asked while hidden only disconnects: the page connects when it is shown', async () => {
    const page = fakeVisibility()
    const { calls, deps: d } = deps({ owner: memoryOwner('u1'), visibility: page.visibility })
    const started = await startSync(d, 'u1')
    page.set(true)
    calls.length = 0

    await started.reconnect()

    expect(calls).toEqual(['disconnect'])
  })

  it('stops following the page once released, and a local-only database never follows it', async () => {
    const page = fakeVisibility()
    const cloud = deps({ owner: memoryOwner('u1'), visibility: page.visibility })
    const started = await startSync(cloud.deps, 'u1')
    started.release()
    expect(page.listeners.size).toBe(0)

    const local = deps({ owner: memoryOwner('u1'), connector: null, visibility: page.visibility })
    await startSync(local.deps, 'u1')
    expect(page.listeners.size).toBe(0)
  })
})

describe('browserPageVisibility', () => {
  it('reads document.visibilityState and its change event', () => {
    let state: DocumentVisibilityState = 'visible'
    const target = new EventTarget() as Document
    Object.defineProperty(target, 'visibilityState', { get: () => state })
    const visibility = browserPageVisibility(target)!
    const listener = vi.fn()
    const unsubscribe = visibility.onChange(listener)

    state = 'hidden'
    target.dispatchEvent(new Event('visibilitychange'))
    expect(visibility.hidden()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)

    unsubscribe()
    target.dispatchEvent(new Event('visibilitychange'))
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('startSync', () => {
  it('opens, repairs the account and connects for the same owner, without clearing', async () => {
    const owner = memoryOwner('u1')
    const { calls, database, deps: d } = deps({ owner })
    await expect(startSync(d, 'u1')).resolves.toMatchObject({ database, cloudSync: true })
    expect(calls).toEqual(['init', 'initializeAccount', 'connect'])
    expect(database.connect).toHaveBeenCalledWith(connector)
  })

  it('reconnects with a clean disconnect first, keeping the local data', async () => {
    const { calls, database, deps: d } = deps({ owner: memoryOwner('u1') })
    const started = await startSync(d, 'u1')
    calls.length = 0
    await started.reconnect()
    expect(calls).toEqual(['disconnect', 'connect'])
    expect(database.connect).toHaveBeenLastCalledWith(connector)
  })

  it('has nothing to reconnect while local-only', async () => {
    const { calls, deps: d } = deps({ owner: memoryOwner('u1'), connector: null })
    const started = await startSync(d, 'u1')
    calls.length = 0
    await started.reconnect()
    expect(calls).toEqual([])
  })

  it("clears another account's local data before connecting", async () => {
    const owner = memoryOwner('someone-else')
    const { calls, deps: d } = deps({ owner })
    await startSync(d, 'u1')
    expect(calls).toEqual(['init', 'clear', 'initializeAccount', 'connect'])
    expect(owner.value).toBe('u1')
  })

  it('does not wait for the connection, and logs a failed connect', async () => {
    const owner = memoryOwner(null)
    const { database, deps: d } = deps({ owner })
    const failure = new Error('no route')
    database.connect.mockReturnValue(new Promise((_resolve, reject) => setTimeout(() => reject(failure), 0)))
    await expect(startSync(d, 'u1')).resolves.toMatchObject({ cloudSync: true })
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(silentLogger.error).toHaveBeenCalledWith('PowerSync connect failed', failure)
  })

  it('keeps going offline when the account repair fails', async () => {
    const owner = memoryOwner(null)
    const { calls, deps: d } = deps({ owner, initializeAccount: () => Promise.reject(new TypeError('Failed to fetch')) })
    await expect(startSync(d, 'u1')).resolves.toMatchObject({ cloudSync: true })
    expect(calls).toEqual(['init', 'connect'])
  })

  it('stays local-only without a PowerSync URL', async () => {
    const owner = memoryOwner(null)
    const { calls, deps: d } = deps({ owner, connector: null })
    await expect(startSync(d, 'u1')).resolves.toMatchObject({ cloudSync: false })
    expect(calls).toEqual(['init', 'initializeAccount'])
  })
})

describe('stopSync', () => {
  it('clears local data, forgets the owner and closes', async () => {
    const calls: string[] = []
    const owner = memoryOwner('u1')
    await stopSync(fakeDatabase(calls), owner)
    expect(calls).toEqual(['clear', 'close'])
    expect(owner.value).toBeNull()
  })
})

describe('browserOwnerStore', () => {
  it('round-trips through storage and survives a throwing storage', () => {
    const store = browserOwnerStore(window.localStorage)
    store.write('u1')
    expect(store.read()).toBe('u1')
    store.write(null)
    expect(store.read()).toBeNull()

    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage
    expect(browserOwnerStore(broken).read()).toBeNull()
    expect(() => browserOwnerStore(broken).write('u1')).not.toThrow()
  })
})

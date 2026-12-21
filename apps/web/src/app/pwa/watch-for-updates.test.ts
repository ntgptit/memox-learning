import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { UPDATE_CHECK_MS, watchForUpdates } from './watch-for-updates'

function setup(initial: { visible?: boolean; online?: boolean; installing?: boolean } = {}) {
  const page = Object.assign(new EventTarget(), { visibilityState: (initial.visible ?? true) ? 'visible' : 'hidden' }) as unknown as Document & { visibilityState: string }
  const win = Object.assign(new EventTarget(), { navigator: { onLine: initial.online ?? true }, setInterval, clearInterval }) as unknown as typeof globalThis
  const registration = { update: vi.fn(async () => undefined), installing: initial.installing ? ({} as ServiceWorker) : null } as unknown as ServiceWorkerRegistration
  const stop = watchForUpdates(registration, page, win)
  return { page, win, registration, stop }
}

describe('watchForUpdates', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('asks for a new build every minute while the app is on screen', () => {
    const { registration, stop } = setup()
    expect(registration.update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(UPDATE_CHECK_MS)
    vi.advanceTimersByTime(UPDATE_CHECK_MS)
    expect(registration.update).toHaveBeenCalledTimes(2)
    stop()
  })

  it('asks as soon as the app comes back to the screen or the network returns', () => {
    const { page, win, registration, stop } = setup()
    page.dispatchEvent(new Event('visibilitychange'))
    win.dispatchEvent(new Event('online'))
    expect(registration.update).toHaveBeenCalledTimes(2)
    stop()
  })

  it('does not ask while hidden, offline, or while a new build is installing', () => {
    for (const state of [{ visible: false }, { online: false }, { installing: true }]) {
      const { page, registration, stop } = setup(state)
      vi.advanceTimersByTime(UPDATE_CHECK_MS)
      page.dispatchEvent(new Event('visibilitychange'))
      expect(registration.update).not.toHaveBeenCalled()
      stop()
    }
  })

  it('stops every check when told to', () => {
    const { page, win, registration, stop } = setup()
    stop()
    vi.advanceTimersByTime(UPDATE_CHECK_MS * 3)
    page.dispatchEvent(new Event('visibilitychange'))
    win.dispatchEvent(new Event('online'))
    expect(registration.update).not.toHaveBeenCalled()
  })

  it('keeps checking after a failed check (offline server, captive portal)', async () => {
    const { registration, stop } = setup()
    vi.mocked(registration.update).mockRejectedValueOnce(new Error('network'))
    vi.advanceTimersByTime(UPDATE_CHECK_MS)
    await Promise.resolve()
    vi.advanceTimersByTime(UPDATE_CHECK_MS)
    expect(registration.update).toHaveBeenCalledTimes(2)
    stop()
  })

  it('notifies onWaiting for every subsequent deploy, not only the first one', () => {
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible' }) as unknown as Document & { visibilityState: string }
    const win = Object.assign(new EventTarget(), {
      navigator: { onLine: true, serviceWorker: { controller: {} as ServiceWorker } },
      setInterval,
      clearInterval,
    }) as unknown as typeof globalThis
    const regTarget = new EventTarget()
    const registration = Object.assign(regTarget, {
      update: vi.fn(async () => undefined),
      installing: null as ServiceWorker | null,
    }) as unknown as ServiceWorkerRegistration & { installing: ServiceWorker | null }
    const onWaiting = vi.fn()
    const stop = watchForUpdates(registration, page, win, onWaiting)

    const deploy = () => {
      const worker = Object.assign(new EventTarget(), { state: 'installing' }) as unknown as ServiceWorker & { state: string }
      registration.installing = worker
      regTarget.dispatchEvent(new Event('updatefound'))
      worker.state = 'installed'
      worker.dispatchEvent(new Event('statechange'))
      registration.installing = null
    }

    deploy()
    deploy()
    expect(onWaiting).toHaveBeenCalledTimes(2)

    stop()
    deploy()
    expect(onWaiting).toHaveBeenCalledTimes(2)
  })
})

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { reloadOnChunkError } from './reload-on-chunk-error'

function memoryStorage() {
  const data = new Map<string, string>()
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) }
}

describe('reloadOnChunkError', () => {
  let stop: (() => void) | undefined
  afterEach(() => stop?.())

  it('reloads into the newest build when a chunk fails to preload, and keeps the error off the screen', () => {
    const reload = vi.fn(() => Promise.resolve())
    stop = reloadOnChunkError({ reload, storage: memoryStorage(), now: () => 1_000_000 })
    const event = new Event('vite:preloadError', { cancelable: true })
    window.dispatchEvent(event)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  it('reloads only once a minute, so a chunk that stays missing shows the normal error', () => {
    const reload = vi.fn(() => Promise.resolve())
    let time = 1_000_000
    stop = reloadOnChunkError({ reload, storage: memoryStorage(), now: () => time })
    window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    const second = new Event('vite:preloadError', { cancelable: true })
    window.dispatchEvent(second)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)
    time += 61_000
    window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('reloads on a rejected dynamic import by its message, and ignores other rejections', () => {
    const reload = vi.fn(() => Promise.resolve())
    stop = reloadOnChunkError({ reload, storage: memoryStorage(), now: () => 1_000_000 })
    const other = new Event('unhandledrejection', { cancelable: true }) as PromiseRejectionEvent
    Object.assign(other, { reason: new Error('boom') })
    window.dispatchEvent(other)
    expect(reload).not.toHaveBeenCalled()
    const chunk = new Event('unhandledrejection', { cancelable: true }) as PromiseRejectionEvent
    Object.assign(chunk, { reason: new TypeError('Failed to fetch dynamically imported module: https://x/assets/study-a.js') })
    window.dispatchEvent(chunk)
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

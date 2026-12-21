import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'

import { describe, expect, it, vi } from 'vitest'

type Handler = (event: Record<string, unknown>) => void

interface FakeWindow {
  url: string
  focused: boolean
  controlled: boolean
}

function runWorker(windows: FakeWindow[]) {
  const handlers = new Map<string, Handler>()
  const waits: Promise<unknown>[] = []
  const messages: { window: string; data: unknown }[] = []
  const navigations: string[] = []
  const focused: string[] = []
  const clientsApi = {
    matchAll: vi.fn(async (options: { includeUncontrolled?: boolean }) =>
      windows
        .filter((window) => options.includeUncontrolled === true || window.controlled)
        .map((window) => ({
          url: window.url,
          focus: vi.fn(async function focus(this: unknown) {
            focused.push(window.url)
            return this
          }),
          postMessage: (data: unknown) => messages.push({ window: window.url, data }),
          navigate: vi.fn(async (url: string) => {
            if (!window.controlled) throw new TypeError('not controlled')
            navigations.push(url)
            return null
          }),
        })),
    ),
    openWindow: vi.fn(async () => null),
  }
  const self = {
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    registration: { showNotification: vi.fn(async () => undefined) },
  }
  runInNewContext(readFileSync(resolve(__dirname, '../../../public/push-sw.js'), 'utf8'), { self, clients: clientsApi })
  const dispatch = async (type: string, event: Record<string, unknown>) => {
    handlers.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) })
    await Promise.allSettled(waits)
  }
  return { dispatch, clientsApi, messages, navigations, focused }
}

describe('push service worker', () => {
  it('tells every open window that the push subscription changed', async () => {
    const worker = runWorker([{ url: '/study', focused: true, controlled: true }])
    await worker.dispatch('pushsubscriptionchange', {})
    expect(worker.messages).toEqual([{ window: '/study', data: { type: 'push-subscription-changed' } }])
  })

  const click = (url: unknown) => ({ notification: { close: vi.fn(), data: { url } } })

  it('hands a tap to the app in a controlled window and focuses it, without reloading the page', async () => {
    const worker = runWorker([{ url: '/study', focused: false, controlled: true }])
    await worker.dispatch('notificationclick', click('/help/chat'))
    expect(worker.messages).toEqual([{ window: '/study', data: { type: 'push-navigate', url: '/help/chat' } }])
    expect(worker.focused).toEqual(['/study'])
    expect(worker.navigations).toEqual([])
    expect(worker.clientsApi.openWindow).not.toHaveBeenCalled()
  })

  it.each([
    ['only an uncontrolled window', [{ url: '/login', focused: true, controlled: false }]],
    ['no window', []],
  ])('opens a window for the tap when there is %s', async (_, windows) => {
    const worker = runWorker(windows)
    await worker.dispatch('notificationclick', click('/help/chat'))
    expect(worker.clientsApi.openWindow).toHaveBeenCalledExactlyOnceWith('/help/chat')
    expect(worker.messages).toEqual([])
  })

  it('opens the start screen for a link outside the app', async () => {
    const worker = runWorker([])
    await worker.dispatch('notificationclick', click('https://evil.test/'))
    expect(worker.clientsApi.openWindow).toHaveBeenCalledExactlyOnceWith('/')
  })
})

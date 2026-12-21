import { describe, expect, it, vi } from 'vitest'

import { onServiceWorkerMessage } from './service-worker-messages'

function fakeContainer() {
  const listeners = new Set<(event: MessageEvent) => void>()
  return {
    addEventListener: (_type: 'message', listener: (event: MessageEvent) => void) => void listeners.add(listener),
    removeEventListener: (_type: 'message', listener: (event: MessageEvent) => void) => void listeners.delete(listener),
    send: (data: unknown) => listeners.forEach((listener) => listener({ data } as MessageEvent)),
  }
}

describe('service worker messages', () => {
  it('passes only messages of the requested type', () => {
    const container = fakeContainer()
    const listener = vi.fn()
    onServiceWorkerMessage('push-subscription-changed', listener, container)
    container.send({ type: 'other' })
    container.send('not an object')
    container.send({ type: 'push-subscription-changed' })
    expect(listener).toHaveBeenCalledExactlyOnceWith({ type: 'push-subscription-changed' })
  })

  it('stops listening when unsubscribed and does nothing without a service worker', () => {
    const container = fakeContainer()
    const listener = vi.fn()
    onServiceWorkerMessage('push-subscription-changed', listener, container)()
    container.send({ type: 'push-subscription-changed' })
    expect(listener).not.toHaveBeenCalled()
    expect(() => onServiceWorkerMessage('push-subscription-changed', listener, undefined)()).not.toThrow()
  })
})

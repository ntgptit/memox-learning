import { describe, expect, it, vi } from 'vitest'

import { followWebPushClicks } from './web-push-navigation'

function fakeContainer() {
  const listeners = new Set<(event: MessageEvent) => void>()
  return {
    addEventListener: (_: 'message', listener: (event: MessageEvent) => void) => listeners.add(listener),
    removeEventListener: (_: 'message', listener: (event: MessageEvent) => void) => listeners.delete(listener),
    post: (data: unknown) => listeners.forEach((listener) => listener({ data } as MessageEvent)),
    size: () => listeners.size,
  }
}

describe('followWebPushClicks', () => {
  it('queues an intent for the path a push tap carries inside the app', () => {
    const intents = { push: vi.fn(() => true) }
    const container = fakeContainer()
    followWebPushClicks(intents, container)
    container.post({ type: 'push-navigate', url: '/help/chat' })
    expect(intents.push).toHaveBeenCalledExactlyOnceWith({ kind: 'push', destination: '/help/chat' })
  })

  it('queues the admin support inbox a support agent push opens (support-chat.md SUP-20)', () => {
    const intents = { push: vi.fn(() => true) }
    const container = fakeContainer()
    followWebPushClicks(intents, container)
    container.post({ type: 'push-navigate', url: '/admin/support' })
    expect(intents.push).toHaveBeenCalledExactlyOnceWith({ kind: 'push', destination: '/admin/support' })
  })

  it('queues a review reminder intent with the notification id for the Opened receipt', () => {
    const intents = { push: vi.fn(() => true) }
    const container = fakeContainer()
    followWebPushClicks(intents, container)
    container.post({ type: 'push-navigate', url: '/study?reminder=0b9f2c1e-1d2a-4c3b-9e8f-7a6b5c4d3e2f' })
    expect(intents.push).toHaveBeenCalledExactlyOnceWith({ kind: 'reminder', destination: '/study', notificationId: '0b9f2c1e-1d2a-4c3b-9e8f-7a6b5c4d3e2f' })
  })

  it.each(['https://evil.test/', '//evil.test/', 42, '/admin', '/study?reminder=not-a-uuid'])('ignores %s', (url) => {
    const intents = { push: vi.fn(() => true) }
    const container = fakeContainer()
    followWebPushClicks(intents, container)
    container.post({ type: 'push-navigate', url })
    container.post({ type: 'other', url: '/help/chat' })
    expect(intents.push).not.toHaveBeenCalled()
  })

  it('stops listening when unsubscribed', () => {
    const container = fakeContainer()
    followWebPushClicks({ push: vi.fn(() => true) }, container)()
    expect(container.size()).toBe(0)
  })
})

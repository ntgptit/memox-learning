// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { onUserInteraction } from './user-interaction'

describe('onUserInteraction', () => {
  it('hears a tap, a key and coming back to a visible tab, until stopped', () => {
    const listener = vi.fn()
    const stop = onUserInteraction(listener)
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    document.dispatchEvent(new Event('visibilitychange'))
    expect(listener).toHaveBeenCalledTimes(3)
    stop()
    window.dispatchEvent(new Event('pointerdown'))
    expect(listener).toHaveBeenCalledTimes(3)
  })
})

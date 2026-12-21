import { describe, expect, it, vi } from 'vitest'

import { appLifecycle } from './app-lifecycle'

describe('appLifecycle in the browser', () => {
  it('subscribes to nothing, so the web build keeps its own page handling', () => {
    const listener = vi.fn()
    const unsubscribers = [appLifecycle.onActiveChange(listener), appLifecycle.onUrlOpen(listener), appLifecycle.onBackButton(listener)]
    for (const unsubscribe of unsubscribers) expect(() => unsubscribe()).not.toThrow()
    expect(listener).not.toHaveBeenCalled()
  })

  it('has no launch link and does not leave', async () => {
    await expect(appLifecycle.launchUrl()).resolves.toBeNull()
    expect(() => appLifecycle.exit()).not.toThrow()
  })
})

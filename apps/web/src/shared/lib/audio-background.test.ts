import { describe, expect, it, vi } from 'vitest'

import { createAudioBackgroundStrategy } from './audio-background'

describe('createAudioBackgroundStrategy', () => {
  it.each([undefined, 'keep-playing' as const])('leaves playback alone for %s', (policy) => {
    const hold = vi.fn()
    const strategy = createAudioBackgroundStrategy(policy)
    strategy.onHidden({ hold })
    expect(hold).not.toHaveBeenCalled()
    expect(strategy.mayStart(true)).toBe(true)
    expect(strategy.mayStart(false)).toBe(true)
  })

  it('holds the player and refuses a hidden start for pause-and-hold', () => {
    const hold = vi.fn()
    const strategy = createAudioBackgroundStrategy('pause-and-hold')
    strategy.onHidden({ hold })
    expect(hold).toHaveBeenCalledOnce()
    expect(strategy.mayStart(true)).toBe(false)
    expect(strategy.mayStart(false)).toBe(true)
  })
})

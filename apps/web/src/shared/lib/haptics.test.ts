import { afterEach, describe, expect, it, vi } from 'vitest'

import { answerHaptic, ANSWER_ANIMATION_CLASS } from './answer-feedback'
import { haptic, HAPTIC_PATTERNS } from './haptics'

describe('haptic', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('vibrates with the pattern of its kind', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    haptic('tick')
    haptic('error')
    expect(vibrate.mock.calls).toEqual([[HAPTIC_PATTERNS.tick], [[...(HAPTIC_PATTERNS.error as number[])]]])
  })

  it('does nothing where the platform cannot vibrate, and never throws', () => {
    vi.stubGlobal('navigator', {})
    expect(() => haptic('success')).not.toThrow()
    vi.stubGlobal('navigator', {
      vibrate: () => {
        throw new Error('blocked')
      },
    })
    expect(() => haptic('success')).not.toThrow()
  })

  it('a right answer buzzes once, a wrong one twice; their movement is off under reduced motion', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    answerHaptic('correct')
    answerHaptic('wrong')
    expect(vibrate.mock.calls).toEqual([[HAPTIC_PATTERNS.success], [[...(HAPTIC_PATTERNS.error as number[])]]])
    expect(Object.values(ANSWER_ANIMATION_CLASS).every((name) => name.startsWith('motion-safe:'))).toBe(true)
  })
})

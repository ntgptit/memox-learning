import { describe, expect, it } from 'vitest'

import { isLearningWindowSize, selectLearningWindow } from './learning-window'

const card = (cardId: string, passedGames = 0) => ({ cardId, passedGames })

describe('selectLearningWindow', () => {
  it('puts started cards first, furthest along first, then new cards in deck order', () => {
    const candidates = [card('n1'), card('s1', 1), card('n2'), card('s3', 3), card('n3'), card('s1b', 1)]
    expect(selectLearningWindow(candidates, { size: 5, shuffle: false })).toEqual(['s3', 's1', 's1b', 'n1', 'n2'])
  })

  it('never lets new cards push out started ones', () => {
    const candidates = Array.from({ length: 7 }, (_, index) => card(`s${index}`, 2)).concat([card('n1')])
    expect(selectLearningWindow(candidates, { size: 5, shuffle: false })).toEqual(['s0', 's1', 's2', 's3', 's4'])
  })

  it('returns fewer cards when the deck has fewer', () => {
    expect(selectLearningWindow([card('a'), card('b')], { size: 10, shuffle: false })).toEqual(['a', 'b'])
    expect(selectLearningWindow([], { size: 5, shuffle: true })).toEqual([])
  })

  it('shuffles inside each group only', () => {
    let seed = 0.37
    const random = () => {
      seed = (seed * 9301 + 0.49297) % 1
      return seed
    }
    const candidates = [card('s1', 1), card('s2', 1), ...Array.from({ length: 10 }, (_, index) => card(`n${index}`))]
    const window = selectLearningWindow(candidates, { size: 5, shuffle: true, random })
    expect(window).toHaveLength(5)
    expect(new Set(window.slice(0, 2))).toEqual(new Set(['s1', 's2']))
    expect(window.slice(2).every((id) => id.startsWith('n'))).toBe(true)
    expect(new Set(window).size).toBe(5)
  })

  it('accepts only the allowed window sizes', () => {
    expect([5, 10, 15, 20].every(isLearningWindowSize)).toBe(true)
    expect(isLearningWindowSize(7)).toBe(false)
  })
})

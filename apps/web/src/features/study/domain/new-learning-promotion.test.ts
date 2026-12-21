import { describe, expect, it } from 'vitest'

import { isReadyForBox1, missingNewLearningSteps } from './new-learning-promotion'

const ALL_STEPS = new Set(['review', 'match', 'guess', 'recall', 'fill'])

describe('New Learning promotion (Box 0 -> Box 1)', () => {
  it('lists the steps still missing, in flow order', () => {
    expect(missingNewLearningSteps(new Set(['match', 'review']))).toEqual(['guess', 'recall', 'fill'])
  })

  it('promotes a Box 0 card once all five games are completed', () => {
    expect(isReadyForBox1(0, ALL_STEPS)).toBe(true)
  })

  it('does not promote while any game is missing', () => {
    expect(isReadyForBox1(0, new Set(['review', 'match', 'guess', 'recall']))).toBe(false)
  })

  it('does not promote again a card already past Box 0 (no duplicate promotion)', () => {
    expect(isReadyForBox1(1, ALL_STEPS)).toBe(false)
    expect(isReadyForBox1(100, ALL_STEPS)).toBe(false)
  })

  it('ignores completion codes that are not New Learning games', () => {
    expect(isReadyForBox1(0, new Set([...ALL_STEPS, 'auto_play']))).toBe(true)
  })

  it('counts only the enabled games', () => {
    expect(isReadyForBox1(0, new Set(['review', 'fill']), ['review', 'fill'])).toBe(true)
    expect(missingNewLearningSteps(new Set(['review']), ['review', 'fill'])).toEqual(['fill'])
    expect(isReadyForBox1(0, ALL_STEPS, [])).toBe(false)
  })
})

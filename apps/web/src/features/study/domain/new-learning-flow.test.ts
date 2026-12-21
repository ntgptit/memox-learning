import { describe, expect, it } from 'vitest'

import { NEW_LEARNING_STEPS, isNewLearningStep, nextStep, stepIndex } from './new-learning-flow'

describe('New Learning flow', () => {
  it('keeps the business order Review -> Match -> Guess -> Recall -> Fill', () => {
    expect(NEW_LEARNING_STEPS).toEqual(['review', 'match', 'guess', 'recall', 'fill'])
  })

  it('walks every step in order and ends after Fill', () => {
    expect(nextStep('review')).toBe('match')
    expect(nextStep('match')).toBe('guess')
    expect(nextStep('guess')).toBe('recall')
    expect(nextStep('recall')).toBe('fill')
    expect(nextStep('fill')).toBeNull()
  })

  it('reports step indexes', () => {
    expect(stepIndex('review')).toBe(0)
    expect(stepIndex('fill')).toBe(4)
  })

  it('validates step codes coming from persisted session state', () => {
    expect(isNewLearningStep('guess')).toBe(true)
    expect(isNewLearningStep('auto_play')).toBe(false)
  })
})

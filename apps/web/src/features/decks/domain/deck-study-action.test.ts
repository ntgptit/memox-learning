import { describe, expect, it } from 'vitest'

import { deckStudyAction } from './deck-study-action'

describe('deckStudyAction', () => {
  it('resumes an unfinished session before anything else', () => {
    expect(deckStudyAction({ newCount: 5, dueCount: 3 }, true)).toBe('resume')
    expect(deckStudyAction({ newCount: 0, dueCount: 0 }, true)).toBe('resume')
  })

  it('reviews the due cards before learning new ones', () => {
    expect(deckStudyAction({ newCount: 5, dueCount: 3 }, false)).toBe('review')
    expect(deckStudyAction({ newCount: 0, dueCount: 1 }, false)).toBe('review')
  })

  it('learns when only new cards are left', () => {
    expect(deckStudyAction({ newCount: 5, dueCount: 0 }, false)).toBe('learn')
  })

  it('shows nothing when there is nothing to study', () => {
    expect(deckStudyAction({ newCount: 0, dueCount: 0 }, false)).toBeNull()
  })
})

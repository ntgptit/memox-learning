import { describe, expect, it } from 'vitest'

import { deckMatchesFilter, deckStudyGroup, deckStudyRank, DECK_FILTERS } from './deck-study-group'

describe('deckStudyGroup', () => {
  it('follows the study button: due cards, an unfinished session, new cards, then nothing to study', () => {
    expect(deckStudyGroup({ newCount: 5, dueCount: 3 }, false)).toBe('review')
    expect(deckStudyGroup({ newCount: 5, dueCount: 3 }, true)).toBe('resume')
    expect(deckStudyGroup({ newCount: 5, dueCount: 0 }, false)).toBe('learn')
    expect(deckStudyGroup({ newCount: 0, dueCount: 0 }, false)).toBe('idle')
  })

  it('ranks the groups in list order', () => {
    const ranks = [
      deckStudyRank({ newCount: 0, dueCount: 1 }, false),
      deckStudyRank({ newCount: 0, dueCount: 0 }, true),
      deckStudyRank({ newCount: 1, dueCount: 0 }, false),
      deckStudyRank({ newCount: 0, dueCount: 0 }, false),
    ]
    expect(ranks).toEqual([0, 1, 2, 3])
  })
})

describe('deckMatchesFilter', () => {
  const summary = (overrides: Partial<{ newCount: number; dueCount: number; learnedCount: number; playableCount: number }>) => ({ newCount: 0, dueCount: 0, learnedCount: 0, playableCount: 0, ...overrides })
  const matches = (value: ReturnType<typeof summary>) => DECK_FILTERS.filter((filter) => deckMatchesFilter(value, filter))

  it('lets a deck with both due and new cards match both chips', () => {
    expect(matches(summary({ newCount: 2, dueCount: 1, playableCount: 5 }))).toEqual(['all', 'due', 'new'])
  })

  it('counts a deck as learned only when it has cards and all of them are learned', () => {
    expect(matches(summary({ learnedCount: 4, playableCount: 4 }))).toEqual(['all', 'learned'])
    expect(matches(summary({ learnedCount: 3, playableCount: 4 }))).toEqual(['all'])
    expect(matches(summary({}))).toEqual(['all'])
  })
})

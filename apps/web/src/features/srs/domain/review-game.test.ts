import { describe, expect, it } from 'vitest'

import { countsInLearnCounters, DEFAULT_REVIEW_GAME, REVIEW_GAMES } from './review-game'

describe('review games', () => {
  it('offers Match, Guess, Recall and Fill, never the plain Review', () => {
    expect([...REVIEW_GAMES].sort()).toEqual(['fill', 'guess', 'match', 'recall'])
    expect(REVIEW_GAMES).toContain(DEFAULT_REVIEW_GAME)
  })

  it('counts only Fill in the learn counters', () => {
    expect(REVIEW_GAMES.filter(countsInLearnCounters)).toEqual(['fill'])
  })
})

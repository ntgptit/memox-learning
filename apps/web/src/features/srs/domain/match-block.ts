export interface MatchBlockState {
  matched: ReadonlySet<string>
  missed: ReadonlySet<string>
}

export const EMPTY_MATCH_BLOCK: MatchBlockState = { matched: new Set(), missed: new Set() }

export interface MatchBlockStep {
  state: MatchBlockState
  attempt: { cardId: string; outcome: 'correct' | 'wrong' }
  scored: { cardId: string; outcome: 'correct' | 'wrong' } | null
  answer: { cardId: string; outcome: 'correct' | 'wrong' } | null
  blockDone: boolean
}

export function pairInBlock(state: MatchBlockState, blockIds: readonly string[], cardId: string, correct: boolean): MatchBlockStep {
  if (!correct) {
    return {
      state: { matched: state.matched, missed: new Set(state.missed).add(cardId) },
      attempt: { cardId, outcome: 'wrong' },
      scored: null,
      answer: null,
      blockDone: false,
    }
  }
  const matched = new Set(state.matched).add(cardId)
  const outcome = state.missed.has(cardId) ? 'wrong' : 'correct'
  const scored = { cardId, outcome } as const
  return {
    state: { matched, missed: state.missed },
    attempt: { cardId, outcome: 'correct' },
    scored,
    answer: scored,
    blockDone: blockIds.every((id) => matched.has(id)),
  }
}

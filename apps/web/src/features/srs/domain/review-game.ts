export const REVIEW_GAMES = ['match', 'guess', 'recall', 'fill'] as const
export type ReviewGameKind = (typeof REVIEW_GAMES)[number]
export const DEFAULT_REVIEW_GAME: ReviewGameKind = 'recall'

export function countsInLearnCounters(game: ReviewGameKind): boolean {
  return game === 'fill'
}

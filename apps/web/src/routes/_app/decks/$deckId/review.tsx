import { createFileRoute } from '@tanstack/react-router'

import { REVIEW_GAMES, type ReviewGameKind } from '@/features/srs'

import { ReviewScreen } from '@/features/review/screens/review-screen'

const OTHER_MODES = ['repeat_intermediate', 'check', 'single_game'] as const
export type OtherReviewMode = (typeof OTHER_MODES)[number]

function isOtherMode(value: unknown): value is OtherReviewMode {
  return typeof value === 'string' && (OTHER_MODES as readonly string[]).includes(value)
}

export const Route = createFileRoute('/_app/decks/$deckId/review')({
  validateSearch: (search: Record<string, unknown>): { mode?: OtherReviewMode; game?: ReviewGameKind } => {
    const game = REVIEW_GAMES.find((kind) => kind === search.game)
    return { ...(isOtherMode(search.mode) ? { mode: search.mode } : {}), ...(game === undefined ? {} : { game }) }
  },
  staticData: { immersive: true, nav: 'decks' },
  component: DeckReviewPage,
})

function DeckReviewPage() {
  const { deckId } = Route.useParams()
  const { mode, game } = Route.useSearch()
  return <ReviewScreen scope={deckId} mode={mode ?? 'repeat'} game={game ?? null} />
}

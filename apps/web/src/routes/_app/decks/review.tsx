import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'

import { REVIEW_GAMES, type ReviewGameKind } from '@/features/srs'

import { useGoBack } from '@/shared/hooks/use-go-back'
import { NoPairScreen } from '@/features/study/screens/no-pair-screen'
import { ReviewScreen } from '@/features/review/screens/review-screen'

const languageId = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null)

export const Route = createFileRoute('/_app/decks/review')({
  validateSearch: (search: Record<string, unknown>): { first?: number; second?: number; game?: ReviewGameKind } => {
    const first = languageId(search.first)
    const second = languageId(search.second)
    const game = REVIEW_GAMES.find((kind) => kind === search.game)
    return first === null || second === null ? {} : { first, second, ...(game === undefined ? {} : { game }) }
  },
  staticData: { immersive: true, nav: 'decks' },
  component: RootReviewPage,
})

function RootReviewPage() {
  const goBack = useGoBack()
  const { first, second, game } = Route.useSearch()
  const scope = useMemo(() => (first === undefined || second === undefined ? null : { firstLanguageId: first, secondLanguageId: second }), [first, second])
  if (scope === null) return <NoPairScreen kind="review" onExit={() => goBack({ to: '/study/today' })} />
  return <ReviewScreen scope={scope} mode="repeat" game={game ?? null} />
}

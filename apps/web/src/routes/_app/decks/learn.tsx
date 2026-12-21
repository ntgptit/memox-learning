import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'

import { LearnScreen } from '@/features/study/screens/learn-screen'
import { useGoBack } from '@/shared/hooks/use-go-back'
import { NoPairScreen } from '@/features/study/screens/no-pair-screen'

const languageId = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null)

export const Route = createFileRoute('/_app/decks/learn')({
  validateSearch: (search: Record<string, unknown>): { first?: number; second?: number } => {
    const first = languageId(search.first)
    const second = languageId(search.second)
    return first === null || second === null ? {} : { first, second }
  },
  staticData: { immersive: true, nav: 'decks' },
  component: RootLearnPage,
})

function RootLearnPage() {
  const goBack = useGoBack()
  const { first, second } = Route.useSearch()
  const scope = useMemo(() => (first === undefined || second === undefined ? null : { firstLanguageId: first, secondLanguageId: second }), [first, second])
  if (scope === null) return <NoPairScreen kind="learn" onExit={() => goBack({ to: '/study/today' })} />
  return <LearnScreen scope={scope} />
}

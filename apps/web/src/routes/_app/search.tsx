import { createFileRoute } from '@tanstack/react-router'

import { SearchScreen } from '@/features/decks/screens/search-screen'

export const Route = createFileRoute('/_app/search')({
  staticData: { nav: 'search', title: 'search.title' },
  validateSearch: (search: Record<string, unknown>): { q?: string; deck?: string; scope?: 'all' } => ({
    ...(typeof search.q === 'string' && search.q !== '' ? { q: search.q } : {}),
    ...(typeof search.deck === 'string' && search.deck !== '' ? { deck: search.deck } : {}),
    ...(search.scope === 'all' ? { scope: 'all' as const } : {}),
  }),
  component: SearchPage,
})

function SearchPage() {
  const { q, deck, scope } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <SearchScreen
      query={q ?? ''}
      deckId={deck}
      scope={scope}
      onQueryChange={(query) => void navigate({ search: (previous) => ({ ...previous, q: query === '' ? undefined : query }), replace: true, resetScroll: false })}
      onScopeChange={(inDeck) => void navigate({ search: (previous) => ({ ...previous, scope: inDeck ? undefined : 'all' }), replace: true, resetScroll: false })}
    />
  )
}

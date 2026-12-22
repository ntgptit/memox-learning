import { useDeferredValue, useMemo, useState } from 'react'

import { CardRepository, useDeckList } from '@/features/catalogue'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { SearchResults, SearchViewProps } from '../ui/search-view'
import { SEARCH_LIMIT, searchDecks, searchRows, searchScope } from './search-model'

const SEARCH_TABLES = ['cards', 'card_sides', 'card_progress', 'srs_boxes', 'decks'] as const

export interface SearchPageInput {
  query: string
  deckId: string | undefined
  scope: 'all' | undefined
  onQueryChange: (query: string) => void
  onScopeChange: (inDeck: boolean) => void
}

export function useSearchPage({ query: initialQuery, deckId, scope, onQueryChange, onScopeChange }: SearchPageInput): SearchViewProps {
  const database = useLocalDatabase()
  const [query, setQuery] = useState(initialQuery)
  const changeQuery = (next: string) => {
    setQuery(next)
    onQueryChange(next)
  }
  const list = useDeckList(database)
  const deferred = useDeferredValue(query.trim())
  const decks = list.status === 'ready' ? list.data.decks : null
  const where = useMemo(() => searchScope(deckId, scope, decks ?? []), [deckId, scope, decks])
  const wanted = deferred !== '' && decks !== null
  const read = useLiveRead(
    wanted ? database : null,
    (db: SqlDatabase) => new CardRepository(db).search(deferred, { deckIds: where.deckIds, limit: SEARCH_LIMIT + 1 }),
    SEARCH_TABLES,
    50,
    `${deferred}|${where.deckIds?.join(',') ?? '*'}`,
  )
  const results = useMemo((): SearchResults => {
    if (query.trim() === '') return { status: 'idle' }
    if (list.status === 'error' || read.status === 'error') return { status: 'error' }
    if (list.status !== 'ready' || read.status !== 'ready') return { status: 'loading' }
    const deckMatches = searchDecks(deferred, list.data.decks, list.data.languages, where.deckIds, new Set(list.data.deckIdsWithCards))
    return {
      status: 'ready',
      decks: deckMatches.decks,
      moreDecks: deckMatches.moreDecks,
      rows: searchRows(read.data, list.data.decks, list.data.languages),
      more: read.data.length > SEARCH_LIMIT,
    }
  }, [query, deferred, list, read, where.deckIds])
  return { query, onQueryChange: changeQuery, scope: where.available ? { inDeck: where.inDeck } : null, onScopeChange, results }
}

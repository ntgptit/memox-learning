import { useState } from 'react'

import { useAuth } from '@/features/auth'
import { DEFAULT_DECK_SORT, PREFERENCE_TABLES, readPreferences, useSavePreference, type DeckSort } from '@/features/preferences'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

export function useDeckListSort(database: LocalDatabase | null): { sort: DeckSort; changeSort: (next: DeckSort) => void } {
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const preferences = useLiveRead(database, readPreferences, PREFERENCE_TABLES)
  const savePreference = useSavePreference(database, ownerId)
  const [pendingSort, setPendingSort] = useState<DeckSort | null>(null)
  const savedSort = preferences.status === 'ready' ? preferences.data['deck.list.sort'] : DEFAULT_DECK_SORT
  const changeSort = (next: DeckSort) => {
    setPendingSort(next)
    savePreference('deck.list.sort', next, () => setPendingSort(null))
  }
  return { sort: pendingSort ?? savedSort, changeSort }
}

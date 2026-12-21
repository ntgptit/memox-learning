import { useEffect } from 'react'

import { useLiveRead, warmLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { DECK_LIST_TABLES, readDeckLevel, readDeckList, type DeckLevelData, type DeckListData } from '../data/deck-list-reader'

export function useDeckList(database: LocalDatabase | null): LiveRead<DeckListData> {
  return useLiveRead(database, readDeckList, DECK_LIST_TABLES, undefined, null, 'deck-list')
}

export function useDeckLevel(database: LocalDatabase | null, parentId: string | null): LiveRead<DeckLevelData> {
  return useLiveRead(database, (db) => readDeckLevel(db, parentId), DECK_LIST_TABLES, undefined, parentId, `deck-level:${parentId ?? ''}`)
}

export function useWarmDeckList(database: LocalDatabase | null, enabled: boolean): void {
  useEffect(() => {
    if (database === null || !enabled) return
    void warmLiveRead(database, 'deck-list', readDeckList)
  }, [database, enabled])
}

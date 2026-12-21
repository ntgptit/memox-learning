import { COVER_TERM_TABLES, readCoverTerms } from '@/features/catalogue'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

const NO_TERMS: ReadonlyMap<string, readonly string[]> = new Map()

export function useDeckCoverTerms(database: LocalDatabase | null, deckIds: readonly string[]): ReadonlyMap<string, readonly string[]> {
  const key = deckIds.join(',')
  const read = useLiveRead(database, (db) => readCoverTerms(db, deckIds), COVER_TERM_TABLES, undefined, key, `deck-cover-terms:${key}`)
  return read.status === 'ready' ? read.data : NO_TERMS
}

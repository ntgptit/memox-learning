import { useMemo } from 'react'

import { readCoverTerms } from '@/features/catalogue'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { HOME_CARD_TABLES, readCardFace, readFirstNewCardId } from '../data/home-cards'
import type { HomeNext, HomeNextCard } from '../domain/home-plan'
import { nextCardSource, type NextCardSource } from '../domain/next-card'

const NO_TERMS: ReadonlyMap<string, readonly string[]> = new Map()

function forKey<T>(read: LiveRead<{ key: string; data: T }>, key: string | null): LiveRead<T> {
  if (key === null || read.status === 'loading') return { status: 'loading' }
  if (read.status === 'error') return read
  return read.data.key === key ? { status: 'ready', data: read.data.data } : { status: 'loading' }
}

export function useCoverTerms(database: LocalDatabase | null, deckIds: readonly string[] | null): LiveRead<ReadonlyMap<string, readonly string[]>> {
  const key = deckIds === null ? null : deckIds.join(',')
  const read = useLiveRead(
    database,
    async (db: SqlDatabase) => ({ key: key ?? '', data: deckIds === null || deckIds.length === 0 ? NO_TERMS : await readCoverTerms(db, deckIds) }),
    HOME_CARD_TABLES,
    undefined,
    key,
    key === null ? null : `home:cover:${key}`,
  )
  return forKey(read, key)
}

async function readCard(database: SqlDatabase, source: NextCardSource): Promise<HomeNextCard | null> {
  const cardId = source.kind === 'card' ? source.cardId : await readFirstNewCardId(database, source.deckId)
  if (cardId === null) return null
  const face = await readCardFace(database, cardId)
  return face === null || face.text.trim() === '' ? null : { deckName: source.deckName, ...face }
}

export function useNextsWithCards(database: LocalDatabase | null, nexts: readonly HomeNext[] | null, dueCoverOf: (deckId: string) => string | null): readonly HomeNext[] | null {
  const sources = useMemo(() => (nexts === null ? null : nexts.map((next) => nextCardSource(next, dueCoverOf))), [nexts, dueCoverOf])
  const key = sources === null ? null : JSON.stringify(sources)
  const read = forKey(
    useLiveRead(
      database,
      async (db: SqlDatabase) => ({ key: key ?? '', data: await Promise.all((sources ?? []).map((source) => (source === null ? null : readCard(db, source).catch(() => null)))) }),
      HOME_CARD_TABLES,
      undefined,
      key,
      key === null ? null : `home:nexts:${key}`,
    ),
    key,
  )
  return useMemo(() => {
    if (nexts === null || sources === null) return null
    if (sources.every((source) => source === null)) return nexts
    if (read.status === 'loading') return null
    const cards = read.status === 'ready' ? read.data : []
    return nexts.map((next, index) => {
      const card = cards[index]
      return card == null || (next.kind !== 'review' && next.kind !== 'learn' && next.kind !== 'resume') ? next : { ...next, card }
    })
  }, [nexts, sources, read])
}

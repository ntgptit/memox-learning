import { useEffect, useMemo, useState } from 'react'

import { DECK_CARDS_TABLES, filterCards, needsAllDeckCards, readDeckCards, viewDeckCards, type DeckCardFilter, type DeckCardSort } from '@/features/catalogue'
import { useLastAddedCardStore } from '@/features/cards'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useLoadMoreOnVisible } from '@/shared/hooks/use-load-more-on-visible'

export const FIRST_CARD_PAGE = 100
export const NEXT_CARD_PAGE = 200

const EPOCH = new Date(0)

export interface DeckCardsQuery {
  query: string
  filter: DeckCardFilter | null
  sort: DeckCardSort
  locale: string
  branch?: boolean
  enabled?: boolean
}

export function useDeckCards(database: LocalDatabase | null, deckId: string, { query, filter, sort, locale, branch = false, enabled = true }: DeckCardsQuery, pageShown: boolean) {
  const pendingAdded = useLastAddedCardStore((state) => (state.deckId === deckId ? state.cardId : null))
  const mark = useLastAddedCardStore((state) => (state.highlight?.deckId === deckId ? state.highlight : null))
  const justAdded = mark?.cardId ?? null
  const markExpiresAt = mark?.expiresAt ?? 0
  const searching = query.trim() !== ''
  const [cardLimit, setCardLimit] = useState(FIRST_CARD_PAGE)
  const narrowed = searching || filter !== null
  const readLimit = searching || pendingAdded !== null || needsAllDeckCards({ filter, sort }) ? null : cardLimit
  const read = useLiveRead(enabled ? database : null, (db) => readDeckCards(db, deckId, readLimit, branch), DECK_CARDS_TABLES, 50, `${branch ? 'branch' : 'own'}:${String(readLimit)}`, `deck-cards:${deckId}:${String(branch)}:${String(readLimit)}`)
  const data = read.status === 'ready' ? read.data : null
  const loadedCards = useMemo(() => data?.cards ?? [], [data])
  const totalCards = data?.total ?? 0
  const now = data?.readAt ?? EPOCH
  const cards = useMemo(() => viewDeckCards(filterCards(loadedCards, query), { filter, sort, locale, now }), [loadedCards, query, filter, sort, locale, now])
  const moreToRead = readLimit !== null && loadedCards.length < totalCards
  const endOfList = useLoadMoreOnVisible<HTMLDivElement>(moreToRead, loadedCards.length, () => setCardLimit((limit) => limit + NEXT_CARD_PAGE))

  useEffect(() => {
    if (pendingAdded === null || data === null || !pageShown) return
    if (!data.cards.some((card) => card.id === pendingAdded)) return
    useLastAddedCardStore.getState().take(deckId)
    document.getElementById(`card-${pendingAdded}`)?.scrollIntoView({ block: 'center' })
  }, [data, pageShown, pendingAdded, deckId])
  useEffect(() => {
    if (justAdded === null) return
    const timer = window.setTimeout(() => useLastAddedCardStore.getState().clearHighlight(justAdded), Math.max(0, markExpiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [justAdded, markExpiresAt])

  return {
    loaded: data !== null,
    loadedCards,
    totalCards,
    cards,
    now,
    narrowed,
    moreToRead,
    endOfList,
    justAdded,
  }
}

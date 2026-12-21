import { useMemo } from 'react'
import { useIntl } from 'react-intl'

import { pairKey, type LanguagePairRef, type readDeckDetail } from '@/features/catalogue'
import { DEFAULT_DECK_SORT, type DeckSort } from '@/features/preferences'

import { buildDeckListModel, type DeckNode } from '../domain/deck-list-model'


function findNode(nodes: readonly DeckNode[], id: string): DeckNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found !== null) return found
  }
  return null
}

type DeckDetailData = Awaited<ReturnType<typeof readDeckDetail>>

export function useDeckNode(data: DeckDetailData | null, openSessionIds: ReadonlySet<string> | null, deckId: string, sort: DeckSort = DEFAULT_DECK_SORT): DeckNode | null {
  const { locale } = useIntl()
  return useMemo(() => {
    if (data === null || data.deck === null || openSessionIds === null) return null
    const codes = new Map(data.languages.map((language) => [Number(language.id), language.code]))
    const decks = data.decks.map((deck) => (deck.id === deckId ? { ...deck, parentId: null } : deck))
    const pairs = new Map<string, LanguagePairRef>()
    for (const deck of decks) if (deck.parentId === null) pairs.set(pairKey(deck), { firstLanguageId: deck.firstLanguageId, secondLanguageId: deck.secondLanguageId })
    const model = buildDeckListModel(
      { decks, codes, pairs: [...pairs.values()], deckIdsWithCards: new Set(data.deckIdsWithCards), openSessionIds, rootSessionPair: null },
      { locale, sort, showHidden: true, pair: null, filter: 'all' },
    )
    return findNode(model.roots, deckId)
  }, [data, openSessionIds, locale, deckId, sort])

}

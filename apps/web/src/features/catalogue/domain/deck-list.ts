import { DEFAULT_DECK_SORT, type DeckSort } from '@/features/preferences'

import { deckDisplayName } from './deck-draft'
import { childrenByParent } from './deck-tree'

export interface DeckListDeck {
  id: string
  parentId: string | null
  firstName: string
  secondName: string
  isHidden: boolean
  createdAt?: string
  updatedAt?: string
}

export interface DeckListRow<T extends DeckListDeck> {
  deck: T
  depth: number
  hasChildren: boolean
  expanded: boolean
}

export function deckListRows<T extends DeckListDeck>(
  decks: readonly T[],
  expanded: ReadonlySet<string>,
  locale: string,
  options: { showHidden?: boolean; sort?: DeckSort; studyRank?: (deck: T) => number } = {},
): DeckListRow<T>[] {
  const showHidden = options.showHidden === true
  const children = childrenByParent(decks)
  const shown = (deck: T) => showHidden || !deck.isHidden
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true })
  const byName = (a: T, b: T) => collator.compare(deckDisplayName(a), deckDisplayName(b))
  const { key, direction } = options.sort ?? DEFAULT_DECK_SORT
  const sign = direction === 'asc' ? 1 : -1
  const dateOf = (deck: T) => (key === 'created' ? deck.createdAt : deck.updatedAt) ?? ''
  const rank = options.studyRank
  const bySort = (a: T, b: T) => {
    if (key === 'study') return (rank === undefined ? 0 : rank(a) - rank(b)) || byName(a, b)
    if (key === 'name') return sign * byName(a, b)
    const byDate = dateOf(a).localeCompare(dateOf(b))
    return byDate === 0 ? byName(a, b) : sign * byDate
  }

  const rows: DeckListRow<T>[] = []
  const seen = new Set<string>()
  const visit = (deck: T, depth: number) => {
    if (!shown(deck) || seen.has(deck.id)) return
    seen.add(deck.id)
    const kids = (children.get(deck.id) ?? []).filter(shown).sort(bySort)
    const isExpanded = expanded.has(deck.id)
    rows.push({ deck, depth, hasChildren: kids.length > 0, expanded: isExpanded })
    if (isExpanded) for (const kid of kids) visit(kid, depth + 1)
  }
  for (const root of [...(children.get(null) ?? [])].sort(bySort)) visit(root, 0)
  return rows
}

export function languagePairLabel(codes: ReadonlyMap<number, string>, firstLanguageId: number, secondLanguageId: number): string {
  const code = (id: number) => (codes.get(id) ?? '?').toUpperCase()
  return `${code(firstLanguageId)} → ${code(secondLanguageId)}`
}

export interface LanguagePairRef {
  firstLanguageId: number
  secondLanguageId: number
}

export function pairKey(pair: LanguagePairRef): string {
  return `${pair.firstLanguageId}-${pair.secondLanguageId}`
}

export function visibleRootDecksOfPair<T extends DeckListDeck & LanguagePairRef>(decks: readonly T[], pair: LanguagePairRef): T[] {
  const ids = new Set(decks.map((deck) => deck.id))
  const key = pairKey(pair)
  return decks.filter((deck) => (deck.parentId === null || !ids.has(deck.parentId)) && !deck.isHidden && pairKey(deck) === key)
}

export function decksOfPair<T extends DeckListDeck & LanguagePairRef>(decks: readonly T[], pair: LanguagePairRef | null): T[] {
  if (pair === null) return [...decks]
  const byId = new Map(decks.map((deck) => [deck.id, deck]))
  const rootPairKey = (deck: T): string => {
    let current = deck
    const seen = new Set<string>()
    while (current.parentId !== null && !seen.has(current.id)) {
      seen.add(current.id)
      const parent = byId.get(current.parentId)
      if (parent === undefined) break
      current = parent
    }
    return pairKey(current)
  }
  const wanted = pairKey(pair)
  return decks.filter((deck) => rootPairKey(deck) === wanted)
}

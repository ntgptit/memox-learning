import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays'

import type { LearningStage } from '@/shared/lib/learning-stage'
import { SRS_LEARNED_POSITION, SRS_NEW_POSITION, isDue, isLateLearningPosition, type SrsBoxPosition } from '@/features/srs'

export type DeckCardFilter = 'due' | 'new' | 'learned' | 'excluded'
export const DECK_CARD_FILTERS: readonly DeckCardFilter[] = ['due', 'new', 'learned', 'excluded']

export type DeckCardSort = 'original' | 'newest' | 'alphabetical' | 'study'
export const DECK_CARD_SORTS: readonly DeckCardSort[] = ['original', 'newest', 'alphabetical', 'study']
export const DEFAULT_DECK_CARD_SORT: DeckCardSort = 'original'

interface ListedCard {
  boxPosition: SrsBoxPosition | null
  isExcluded: boolean
  isUnboxed: boolean
  lastAnsweredAt: string | null
  reviewIntervalMs: number | null
}

export type DeckCardGroup = 'learned' | 'lateLearning' | 'earlyLearning' | 'new'

export function deckCardGroup(card: Pick<ListedCard, 'boxPosition' | 'isExcluded' | 'isUnboxed'>): DeckCardGroup | null {
  if (card.isExcluded || card.isUnboxed) return null
  const position = card.boxPosition ?? SRS_NEW_POSITION
  if (position === SRS_NEW_POSITION) return 'new'
  if (position === SRS_LEARNED_POSITION) return 'learned'
  return isLateLearningPosition(position) ? 'lateLearning' : 'earlyLearning'
}

export function cardLearningStage(card: Pick<ListedCard, 'boxPosition' | 'isExcluded' | 'isUnboxed'>): LearningStage | null {
  if (card.isExcluded) return 'excluded'
  const group = deckCardGroup(card)
  if (group === null) return null
  return group === 'lateLearning' ? 'late' : group === 'earlyLearning' ? 'learning' : group
}

export function isDeckCardDue(card: ListedCard, now: Date): boolean {
  if (card.lastAnsweredAt === null || card.reviewIntervalMs === null) return false
  return isDue({ isExcluded: card.isExcluded, boxPosition: card.boxPosition, reviewIntervalMs: card.reviewIntervalMs, progressPercent: 0, lastAnsweredAt: card.lastAnsweredAt }, now)
}

export function deckCardMatchesFilter(card: ListedCard, filter: DeckCardFilter, now: Date): boolean {
  if (filter === 'excluded') return card.isExcluded
  if (filter === 'due') return isDeckCardDue(card, now)
  const group = deckCardGroup(card)
  return filter === 'new' ? group === 'new' : group === 'learned'
}

export interface DeckCardView {
  filter: DeckCardFilter | null
  sort: DeckCardSort
}

export interface DeckCardViewOptions extends DeckCardView {
  locale: string
  now: Date
}

export function viewDeckCards<T extends ListedCard & { first: { text: string } }>(cards: readonly T[], options: DeckCardViewOptions): T[] {
  const { filter, now } = options
  const shown = filter === null ? [...cards] : cards.filter((card) => deckCardMatchesFilter(card, filter, now))
  if (options.sort === 'newest') return shown.reverse()
  if (options.sort === 'original') return shown
  if (options.sort === 'study') return studyOrder(shown, now)
  const collator = new Intl.Collator(options.locale, { sensitivity: 'base', numeric: true })
  return shown.sort((a, b) => collator.compare(a.first.text, b.first.text))
}

export function needsAllDeckCards(options: Pick<DeckCardViewOptions, 'filter' | 'sort'>): boolean {
  return options.filter !== null || options.sort !== DEFAULT_DECK_CARD_SORT
}

export interface DeckCardViewSearch {
  filter?: DeckCardFilter
  sort?: DeckCardSort
}

export function parseDeckCardViewSearch(search: Record<string, unknown> | DeckCardView): DeckCardViewSearch {
  const view: DeckCardViewSearch = {}
  if (DECK_CARD_FILTERS.includes(search.filter as DeckCardFilter)) view.filter = search.filter as DeckCardFilter
  if (search.sort !== DEFAULT_DECK_CARD_SORT && DECK_CARD_SORTS.includes(search.sort as DeckCardSort)) view.sort = search.sort as DeckCardSort
  return view
}

export type DeckCardDue = { kind: 'now'; daysAgo: number } | { kind: 'today' } | { kind: 'tomorrow' } | { kind: 'days'; days: number }

function dueMoment(card: ListedCard): number | null {
  const group = deckCardGroup(card)
  if (group !== 'lateLearning' && group !== 'earlyLearning') return null
  if (card.lastAnsweredAt === null || card.reviewIntervalMs === null) return null
  const moment = Date.parse(card.lastAnsweredAt) + card.reviewIntervalMs
  return Number.isNaN(moment) ? null : moment
}

export function deckCardNextDue(card: ListedCard, now: Date): DeckCardDue | null {
  const moment = dueMoment(card)
  if (moment === null) return null
  if (moment <= now.getTime()) return { kind: 'now', daysAgo: differenceInCalendarDays(now, new Date(moment)) }
  const days = differenceInCalendarDays(new Date(moment), now)
  if (days <= 0) return { kind: 'today' }
  return days === 1 ? { kind: 'tomorrow' } : { kind: 'days', days }
}

function studyOrder<T extends ListedCard>(cards: readonly T[], now: Date): T[] {
  const rank = (card: T): [number, number] => {
    const moment = dueMoment(card)
    if (moment !== null) return [moment <= now.getTime() ? 0 : 1, moment]
    const group = deckCardGroup(card)
    if (group === 'new') return [2, 0]
    if (group === 'learned') return [3, 0]
    return [4, 0]
  }
  return cards
    .map((card, index) => ({ card, index, key: rank(card) }))
    .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.index - b.index)
    .map((entry) => entry.card)
}

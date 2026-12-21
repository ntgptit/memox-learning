export type DeckSortKey = 'name' | 'created' | 'updated' | 'study'
export type DeckSortDirection = 'asc' | 'desc'
export interface DeckSort {
  key: DeckSortKey
  direction: DeckSortDirection
}
export const DEFAULT_DECK_SORT: DeckSort = { key: 'name', direction: 'asc' }
export const DECK_SORT_KEYS: readonly DeckSortKey[] = ['name', 'created', 'updated', 'study']

export const DECK_SORT_CHOICES: readonly DeckSort[] = [
  { key: 'name', direction: 'asc' },
  { key: 'name', direction: 'desc' },
  { key: 'created', direction: 'asc' },
  { key: 'created', direction: 'desc' },
  { key: 'updated', direction: 'asc' },
  { key: 'updated', direction: 'desc' },
  { key: 'study', direction: 'asc' },
]

export function isDeckSort(value: unknown): value is DeckSort {
  if (typeof value !== 'object' || value === null) return false
  const { key, direction } = value as Record<string, unknown>
  return DECK_SORT_CHOICES.some((choice) => choice.key === key && choice.direction === direction)
}

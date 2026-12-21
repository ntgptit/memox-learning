import { useCallback } from 'react'

import type { DeckSort } from '@/features/preferences'
import { useT } from '@/shared/hooks/use-t'

const SORT_LABEL = {
  'name:asc': 'deck.list.sort.name:asc',
  'name:desc': 'deck.list.sort.name:desc',
  'created:asc': 'deck.list.sort.created:asc',
  'created:desc': 'deck.list.sort.created:desc',
  'updated:asc': 'deck.list.sort.updated:asc',
  'updated:desc': 'deck.list.sort.updated:desc',
  'study:asc': 'deck.list.sort.study:asc',
} as const

export const sortKey = (sort: DeckSort) => `${sort.key}:${sort.direction}`

export const ALL_PAIRS = '__all__'

export function useDeckSortLabel(): (sort: DeckSort) => string {
  const t = useT()
  return useCallback((sort: DeckSort) => t(SORT_LABEL[sortKey(sort) as keyof typeof SORT_LABEL] ?? SORT_LABEL['name:asc']), [t])
}

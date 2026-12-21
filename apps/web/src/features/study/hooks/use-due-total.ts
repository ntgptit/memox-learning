import { useMemo } from 'react'
import { useIntl } from 'react-intl'

import { deckListRows, useDeckList } from '@/features/catalogue'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

export function useDueTotal(database: LocalDatabase | null): number {
  const { locale } = useIntl()
  const list = useDeckList(database)
  const decks = list.status === 'ready' ? list.data.decks : null
  return useMemo(() => {
    if (decks === null) return 0
    return deckListRows(decks, new Set(), locale).reduce((sum, row) => sum + row.deck.summary.dueCount, 0)
  }, [decks, locale])
}

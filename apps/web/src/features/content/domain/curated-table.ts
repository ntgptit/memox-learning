import type { TableSpec } from '@/shared/lib/table-state'

import type { DeckStatus } from './curated-deck'

export const DECK_STATUSES: readonly DeckStatus[] = ['draft', 'review', 'published', 'archived']

export const DECKS_TABLE: TableSpec = {
  filters: [{ id: 'status', accepts: (value) => (DECK_STATUSES as readonly string[]).includes(value) }],
  sortKeys: ['updated', 'name', 'cards'],
  defaultSort: { key: 'updated', dir: 'desc' },
}

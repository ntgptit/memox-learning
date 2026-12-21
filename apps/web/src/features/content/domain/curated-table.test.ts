import { describe, expect, it } from 'vitest'

import { parseTableState } from '@/shared/lib/table-state'

import { DECKS_TABLE } from './curated-table'

describe('the curated decks table', () => {
  it('starts with the latest change and takes a status and the whitelisted sorts', () => {
    expect(parseTableState({}, DECKS_TABLE).sort).toEqual({ key: 'updated', dir: 'desc' })
    expect(parseTableState({ status: 'review', sort: 'cards.asc' }, DECKS_TABLE)).toMatchObject({ filters: { status: 'review' }, sort: { key: 'cards', dir: 'asc' } })
    expect(parseTableState({ status: 'deleted', sort: 'version.asc' }, DECKS_TABLE)).toMatchObject({ filters: {}, sort: { key: 'updated', dir: 'desc' } })
  })
})

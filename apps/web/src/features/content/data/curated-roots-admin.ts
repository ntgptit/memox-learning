import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import type { DeckStatus } from '../domain/curated-deck'
import type { CuratedDeckSummary } from './curated-decks-admin'

interface RootPageRecord {
  id: string
  first_language_id: number
  second_language_id: number
  first_name: string
  second_name: string
  status: DeckStatus
  version: number
  source_id: string
  card_total: number | string
  sub_deck_total: number | string
  updated_at: string
  total: number | string
}

export interface CuratedRoot {
  deck: CuratedDeckSummary
  subDecks: number
  cards: number
}

export function listCuratedRootsPage(client: SupabaseClient, state: TableState): Promise<TablePage<CuratedRoot>> {
  const fetchRows = async (offset: number, limit: number): Promise<RootPageRecord[]> => {
    const { data, error } = await client.rpc('fc_content_list_curated_decks_page', {
      p_search: state.search === '' ? null : state.search,
      p_status: state.filters.status ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as RootPageRecord[]
  }
  return readTablePage(
    fetchRows,
    state,
    (record): CuratedRoot => ({
      deck: {
        id: record.id,
        firstLanguageId: record.first_language_id,
        secondLanguageId: record.second_language_id,
        firstName: record.first_name,
        secondName: record.second_name,
        status: record.status,
        version: record.version,
        sourceId: record.source_id,
        cardCount: Number(record.card_total),
        tagIds: [],
        updatedAt: record.updated_at,
        parentId: null,
      },
      subDecks: Number(record.sub_deck_total),
      cards: Number(record.card_total),
    }),
    (record) => record.total,
  )
}

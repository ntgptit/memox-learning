import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listCuratedRootsPage } from './curated-roots-admin'

describe('listCuratedRootsPage', () => {
  it('sends the table state and maps the top decks with their tree sums and the total', async () => {
    const record = { id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', status: 'review', version: 2, source_id: 's1', card_total: '12', sub_deck_total: '3', updated_at: '2026-11-10T00:00:00Z', total: '7' }
    const rpc = vi.fn().mockResolvedValue({ data: [record], error: null })
    const page = await listCuratedRootsPage({ rpc } as unknown as SupabaseClient, { search: 'gr', filters: { status: 'review' }, sort: { key: 'cards', dir: 'desc' }, page: 2, size: 20 })
    expect(rpc).toHaveBeenCalledWith('fc_content_list_curated_decks_page', { p_search: 'gr', p_status: 'review', p_sort: 'cards_desc', p_limit: 20, p_offset: 20 })
    expect(page.total).toBe(7)
    expect(page.rows[0]).toMatchObject({ subDecks: 3, cards: 12, deck: { id: 'd1', status: 'review', parentId: null, firstName: 'Greetings' } })
  })

  it('has no filter as null and throws the server error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } })
    await expect(listCuratedRootsPage({ rpc } as unknown as SupabaseClient, { search: '', filters: {}, sort: { key: 'updated', dir: 'desc' }, page: 1, size: 20 })).rejects.toMatchObject({ code: '42501' })
    expect(rpc).toHaveBeenCalledWith('fc_content_list_curated_decks_page', { p_search: null, p_status: null, p_sort: 'updated_desc', p_limit: 20, p_offset: 0 })
  })
})

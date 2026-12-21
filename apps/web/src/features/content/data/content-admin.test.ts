import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { archiveSource, listSources, listSourcesPage, listTags, listTagsPage, saveSource, saveTag } from './content-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('content admin data', () => {
  it('lists tags with the archived flag as a boolean', async () => {
    const client = clientReturning({ data: [{ id: 't1', kind: 'exam', slug: 'topik-i', name: 'TOPIK I', sort_order: 1, archived_at: null }, { id: 't2', kind: 'topic', slug: 'old', name: 'Old', sort_order: 2, archived_at: '2026-11-01T00:00:00Z' }], error: null })
    const tags = await listTags(client)
    expect(client.rpc).toHaveBeenCalledWith('fc_content_list_content_tags', { p_kind: null, p_include_archived: true })
    expect(tags).toEqual([
      { id: 't1', kind: 'exam', slug: 'topik-i', name: 'TOPIK I', sortOrder: 1, archived: false },
      { id: 't2', kind: 'topic', slug: 'old', name: 'Old', sortOrder: 2, archived: true },
    ])
  })

  it('saves a tag with the draft as parameters', async () => {
    const client = clientReturning({ data: 'id', error: null })
    await saveTag(client, { id: null, kind: 'topic', slug: 'travel', name: 'Travel', sortOrder: 3 })
    expect(client.rpc).toHaveBeenCalledWith('fc_content_save_content_tag', { p_id: null, p_kind: 'topic', p_slug: 'travel', p_name: 'Travel', p_sort_order: 3 })
  })

  it('lists and saves sources', async () => {
    const list = clientReturning({ data: [{ id: 's1', name: 'Team', author: null, url: null, license: 'self_authored', license_note: null, archived_at: null }], error: null })
    await expect(listSources(list)).resolves.toEqual([{ id: 's1', name: 'Team', author: null, url: null, license: 'self_authored', licenseNote: null, archived: false }])
    const save = clientReturning({ data: 'id', error: null })
    await saveSource(save, { id: 's1', name: 'Team', author: '', url: '', license: 'licensed', licenseNote: 'Contract 1' })
    expect(save.rpc).toHaveBeenCalledWith('fc_content_save_content_source', { p_id: 's1', p_name: 'Team', p_author: '', p_url: '', p_license: 'licensed', p_license_note: 'Contract 1' })
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '23505' }
    await expect(archiveSource(clientReturning({ data: null, error: refusal }), 's1', true)).rejects.toBe(refusal)
  })
})

describe('the paged tag and source reads', () => {
  const state = { search: 'du', filters: { kind: 'topic', state: 'archived' }, sort: { key: 'name', dir: 'desc' }, page: 2, size: 50 } as const

  it('sends the table state to the tags page and maps the rows with the total', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ id: 't1', kind: 'topic', slug: 'du-lich', name: 'Du lịch', sort_order: 1, archived: true, total: '51' }], error: null })
    const page = await listTagsPage({ rpc } as unknown as SupabaseClient, state)
    expect(rpc).toHaveBeenCalledWith('fc_content_list_content_tags_page', { p_search: 'du', p_kind: 'topic', p_state: 'archived', p_sort: 'name_desc', p_limit: 50, p_offset: 50 })
    expect(page).toEqual({ rows: [{ id: 't1', kind: 'topic', slug: 'du-lich', name: 'Du lịch', sortOrder: 1, archived: true }], total: 51 })
  })

  it('sends the table state to the sources page, with no filter as null', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ id: 's1', name: 'Our team', author: null, url: null, license: 'self_authored', license_note: null, archived: false, total: 1 }], error: null })
    const page = await listSourcesPage({ rpc } as unknown as SupabaseClient, { search: '', filters: {}, sort: { key: 'name', dir: 'asc' }, page: 1, size: 20 })
    expect(rpc).toHaveBeenCalledWith('fc_content_list_content_sources_page', { p_search: null, p_license: null, p_state: null, p_sort: 'name_asc', p_limit: 20, p_offset: 0 })
    expect(page.total).toBe(1)
    expect(page.rows[0]).toMatchObject({ id: 's1', license: 'self_authored', archived: false })
  })
})

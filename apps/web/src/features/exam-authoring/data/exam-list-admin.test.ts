import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listExamsPage } from './exam-list-admin'

describe('listExamsPage', () => {
  it('sends the table state and maps the exams with the total of the whole result', async () => {
    const record = { id: 'e1', code: 'topik-1', title: 'TOPIK I', status: 'draft', kind: 'practice', format_name: 'TOPIK I (paper)', blueprint_id: 'b1', blueprint_version: 2, group_count: '6', live_version: 1, version_count: '2', updated_at: '2026-11-10T00:00:00Z', deleted_at: null, total: '9' }
    const rpc = vi.fn().mockResolvedValue({ data: [record], error: null })
    const page = await listExamsPage({ rpc } as unknown as SupabaseClient, { search: 'topik', filters: { state: 'live', kind: 'practice' }, sort: { key: 'groups', dir: 'desc' }, page: 2, size: 20 })
    expect(rpc).toHaveBeenCalledWith('fc_exams_list_exams_page', { p_search: 'topik', p_state: 'live', p_kind: 'practice', p_sort: 'groups_desc', p_limit: 20, p_offset: 20 })
    expect(page).toEqual({
      rows: [{ id: 'e1', code: 'topik-1', title: 'TOPIK I', status: 'draft', kind: 'practice', formatName: 'TOPIK I (paper)', blueprintId: 'b1', blueprintVersion: 2, groupCount: 6, liveVersion: 1, versionCount: 2, updatedAt: '2026-11-10T00:00:00Z', deletedAt: null }],
      total: 9,
    })
  })

  it('normalises a missing deleted_at column from an older server to null instead of undefined', async () => {
    const record = { id: 'e2', code: 'topik-2', title: 'TOPIK II', status: 'draft', format_name: 'TOPIK II', blueprint_id: 'b2', blueprint_version: 1, group_count: '4', live_version: null, version_count: '0', updated_at: '2026-11-10T00:00:00Z', total: '1' }
    const rpc = vi.fn().mockResolvedValue({ data: [record], error: null })
    const page = await listExamsPage({ rpc } as unknown as SupabaseClient, { search: '', filters: {}, sort: { key: 'updated', dir: 'desc' }, page: 1, size: 20 })
    expect(page.rows[0]?.deletedAt).toBeNull()
  })

  it('has no filter as null and throws the server error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } })
    await expect(listExamsPage({ rpc } as unknown as SupabaseClient, { search: '', filters: {}, sort: { key: 'updated', dir: 'desc' }, page: 1, size: 20 })).rejects.toMatchObject({ code: '42501' })
    expect(rpc).toHaveBeenCalledWith('fc_exams_list_exams_page', { p_search: null, p_state: null, p_kind: null, p_sort: 'updated_desc', p_limit: 20, p_offset: 0 })
  })
})

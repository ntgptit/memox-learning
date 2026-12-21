import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { TableState } from '@/shared/lib/table-state'

import { readAuditLogsPage } from './audit-log-reader'

const record = {
  id: 7, occurred_at: '2026-11-10T10:00:00Z', actor_id: 'a1', actor_email: 'admin@example.com', action: 'role.granted',
  target_type: 'user', target_id: 'u9', before: null, after: { role: 'editor' }, reason: null, total: '130',
}

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient
const first: TableState = { search: '', filters: {}, sort: { key: 'occurred', dir: 'desc' }, page: 1, size: 20 }

describe('readAuditLogsPage', () => {
  const now = new Date('2026-11-10T12:00:00.000Z')

  it('asks for one page with the table state as parameters, and returns the rows with the total of the whole result', async () => {
    const client = clientReturning({ data: [record], error: null })
    const page = await readAuditLogsPage(client, { search: 'admin', filters: { action: 'role.granted', period: '24h', target: 'u9' }, sort: { key: 'actor', dir: 'asc' }, page: 2, size: 50 }, now)
    expect(client.rpc).toHaveBeenCalledWith('fc_admin_list_audit_logs', {
      p_action: 'role.granted',
      p_target_type: 'user',
      p_target_id: 'u9',
      p_from: '2026-11-09T12:00:00.000Z',
      p_search: 'admin',
      p_sort: 'actor_asc',
      p_limit: 50,
      p_offset: 50,
    })
    expect(page).toEqual({
      rows: [{ id: 7, occurredAt: '2026-11-10T10:00:00Z', actorId: 'a1', actorEmail: 'admin@example.com', action: 'role.granted', targetType: 'user', targetId: 'u9', before: null, after: { role: 'editor' }, reason: null }],
      total: 130,
    })
  })

  it('sends no filters when there are none, newest first', async () => {
    const client = clientReturning({ data: [], error: null })
    await readAuditLogsPage(client, first, now)
    expect(client.rpc).toHaveBeenCalledWith('fc_admin_list_audit_logs', { p_action: null, p_target_type: null, p_target_id: null, p_from: null, p_search: null, p_sort: 'occurred_desc', p_limit: 20, p_offset: 0 })
  })

  it('learns the total from the first page when the page asked for is past the end', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [record], error: null })
    const page = await readAuditLogsPage({ rpc } as unknown as SupabaseClient, { ...first, page: 9 }, now)
    expect(page).toEqual({ rows: [], total: 130 })
  })

  it('throws the server error', async () => {
    await expect(readAuditLogsPage(clientReturning({ data: null, error: new Error('denied') }), first, now)).rejects.toThrow('denied')
  })
})

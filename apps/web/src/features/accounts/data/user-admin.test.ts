import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { TableState } from '@/shared/lib/table-state'

import { deleteUser, getUser, listUsersPage, searchUsers } from './user-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const record = { id: 'u1', email: 'a@example.com', display_name: null, native_language_id: null, learning_goal: null, created_at: '2026-11-01T00:00:00Z', last_sign_in_at: null, status: 'active', roles: ['editor'], is_super_admin: false }
const first: TableState = { search: '', filters: {}, sort: { key: 'created', dir: 'desc' }, page: 1, size: 20 }

describe('listUsersPage', () => {
  it('maps the table state to the RPC parameters and the rows to camelCase, with the total of the whole result', async () => {
    const client = clientReturning({ data: [{ ...record, native_language_id: 2, learning_goal: 'exam', total: '120' }], error: null })
    const page = await listUsersPage(client, { search: 'ann', filters: { status: 'deactivated', role: 'admin' }, sort: { key: 'last_sign_in', dir: 'asc' }, page: 3, size: 50 })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_users', { p_search: 'ann', p_status: 'deactivated', p_role: 'admin', p_limit: 50, p_offset: 100, p_sort: 'last_sign_in_asc' })
    expect(page).toEqual({
      rows: [{ id: 'u1', email: 'a@example.com', displayName: null, nativeLanguageId: 2, learningGoal: 'exam', createdAt: '2026-11-01T00:00:00Z', lastSignInAt: null, status: 'active', roles: ['editor'], isSuperAdmin: false }],
      total: 120,
    })
  })

  it('sends no filter and no search when there are none, newest first', async () => {
    const client = clientReturning({ data: [], error: null })
    await listUsersPage(client, first)
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_users', { p_search: null, p_status: null, p_role: null, p_limit: 20, p_offset: 0, p_sort: 'created_desc' })
  })

  it('sends the created range as UTC day bounds (the end exclusive)', async () => {
    const client = clientReturning({ data: [], error: null })
    await listUsersPage(client, { ...first, filters: { from: '2026-02-01', to: '2026-02-28' }, sort: { key: 'name', dir: 'asc' } })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_users', expect.objectContaining({ p_sort: 'name_asc', p_created_from: '2026-02-01T00:00:00Z', p_created_to: '2026-03-01T00:00:00.000Z' }))
  })

  it('learns the total from the first page when the page asked for is past the end', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [{ ...record, total: 7 }], error: null })
    const page = await listUsersPage({ rpc } as unknown as SupabaseClient, { ...first, page: 9 })
    expect(page).toEqual({ rows: [], total: 7 })
    expect(rpc).toHaveBeenLastCalledWith('fc_accounts_list_users', expect.objectContaining({ p_limit: 1, p_offset: 0 }))
  })

  it('throws the server error', async () => {
    await expect(listUsersPage(clientReturning({ data: null, error: new Error('denied') }), first)).rejects.toThrow('denied')
  })
})

describe('getUser', () => {
  it('returns the details with numbers as numbers', async () => {
    const client = clientReturning({
      data: [{ ...record, native_language_id: 2, learning_goal: 'exam', deactivated_at: null, deactivation_reason: null, deck_count: '3', card_count: 12, session_count: '5', last_study_at: '2026-11-09T00:00:00Z' }],
      error: null,
    })
    const detail = await getUser(client, 'u1')
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_get_user', { p_user: 'u1' })
    expect(detail).toMatchObject({ id: 'u1', deckCount: 3, cardCount: 12, sessionCount: 5, lastStudyAt: '2026-11-09T00:00:00Z' })
  })

  it('returns null for an unknown account', async () => {
    await expect(getUser(clientReturning({ data: [], error: null }), 'nope')).resolves.toBeNull()
  })
})

describe('actions and errors', () => {
  it('sends the typed e-mail and the reason with a delete', async () => {
    const client = clientReturning({ data: null, error: null })
    await deleteUser(client, 'u1', 'a@example.com', 'gdpr')
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_delete_user', { p_user: 'u1', p_email: 'a@example.com', p_reason: 'gdpr' })
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '42501', message: 'only the super admin' }
    await expect(deleteUser(clientReturning({ data: null, error: refusal }), 'u1', 'a@example.com', 'x')).rejects.toBe(refusal)
  })
})

describe('searchUsers', () => {
  it('reads the first accounts by name for what was typed, trimmed, and none typed reads the first accounts', async () => {
    const client = clientReturning({ data: [{ ...record, total: 1 }], error: null })
    expect(await searchUsers(client, '  ann ', 8)).toEqual([expect.objectContaining({ id: 'u1', email: 'a@example.com', roles: ['editor'] })])
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_users', { p_search: 'ann', p_limit: 8, p_offset: 0, p_sort: 'name_asc' })
    await searchUsers(client, '   ', 8)
    expect(client.rpc).toHaveBeenLastCalledWith('fc_accounts_list_users', { p_search: null, p_limit: 8, p_offset: 0, p_sort: 'name_asc' })
  })

  it('throws what the server refused', async () => {
    await expect(searchUsers(clientReturning({ data: null, error: { code: '42501' } }), 'a', 8)).rejects.toEqual({ code: '42501' })
  })
})

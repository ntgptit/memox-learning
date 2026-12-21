import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { TableState } from '@/shared/lib/table-state'

import { deleteRole, listRoleHoldersPage, listRoles, saveRole } from './role-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient
const first: TableState = { search: '', filters: {}, sort: { key: 'granted', dir: 'desc' }, page: 1, size: 20 }
const record = { user_id: 'u1', email: 'a@x.vn', display_name: 'Lan', granted_at: '2026-11-01T00:00:00Z', total: '7' }

describe('listRoleHoldersPage', () => {
  it('maps the rows with the total of the whole result, for the admin role when none is chosen', async () => {
    const client = clientReturning({ data: [record], error: null })
    expect(await listRoleHoldersPage(client, first)).toEqual({ rows: [{ id: 'u1', email: 'a@x.vn', displayName: 'Lan', grantedAt: '2026-11-01T00:00:00Z' }], total: 7 })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_role_holders', { p_role: 'admin', p_search: null, p_sort: 'granted_desc', p_limit: 20, p_offset: 0 })
  })

  it('maps the table state: the chosen role, the search, the sort and the page', async () => {
    const client = clientReturning({ data: [], error: null })
    await listRoleHoldersPage(client, { search: 'lan', filters: { role: 'editor' }, sort: { key: 'name', dir: 'asc' }, page: 3, size: 50 })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_role_holders', { p_role: 'editor', p_search: 'lan', p_sort: 'name_asc', p_limit: 50, p_offset: 100 })
  })

  it('learns the total from the first page when the page asked for is past the end', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [record], error: null })
    expect(await listRoleHoldersPage({ rpc } as unknown as SupabaseClient, { ...first, page: 9 })).toEqual({ rows: [], total: 7 })
  })

  it('throws the server error', async () => {
    await expect(listRoleHoldersPage(clientReturning({ data: null, error: { code: '42501' } }), first)).rejects.toMatchObject({ code: '42501' })
  })
})

describe('listRoles', () => {
  it('gives each role the permissions the database grants it, none for a role without rows', async () => {
    const rpc = vi.fn((name: string) =>
      Promise.resolve(
        name === 'fc_accounts_list_roles'
          ? { data: [{ code: 'editor', name: 'Editor', description: '', is_system: true, holder_count: '3' }, { code: 'grader', name: 'Grader', description: '', is_system: false, holder_count: 0 }], error: null }
          : { data: { permissions: [], roles: [{ code: 'editor', permissions: ['exams.edit', 'stories.edit'] }] }, error: null },
      ),
    )
    const roles = await listRoles({ rpc } as unknown as SupabaseClient)
    expect(rpc).toHaveBeenCalledWith('fc_accounts_list_role_permissions')
    expect(roles).toEqual([
      { code: 'editor', name: 'Editor', description: '', isSystem: true, holderCount: 3, permissions: ['exams.edit', 'stories.edit'] },
      { code: 'grader', name: 'Grader', description: '', isSystem: false, holderCount: 0, permissions: [] },
    ])
  })

  it('throws when either read fails', async () => {
    const refusal = new Error('denied')
    const rpc = vi.fn((name: string) => Promise.resolve(name === 'fc_accounts_list_roles' ? { data: [], error: null } : { data: null, error: refusal }))
    await expect(listRoles({ rpc } as unknown as SupabaseClient)).rejects.toBe(refusal)
  })
})

describe('saveRole', () => {
  const draft = { name: 'Tag editors', description: 'Tags', permissions: ['taxonomy.manage'] }

  it('creates a role without a code and returns the code the server made', async () => {
    const client = clientReturning({ data: 'custom_1a2b3c4d', error: null })
    expect(await saveRole(client, null, draft)).toBe('custom_1a2b3c4d')
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_save_role', { p_code: null, p_name: 'Tag editors', p_description: 'Tags', p_permissions: ['taxonomy.manage'] })
  })

  it('edits a role by its code and throws the server error', async () => {
    const client = clientReturning({ data: null, error: { code: '23505' } })
    await expect(saveRole(client, 'custom_1a2b3c4d', draft)).rejects.toMatchObject({ code: '23505' })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_save_role', { p_code: 'custom_1a2b3c4d', p_name: 'Tag editors', p_description: 'Tags', p_permissions: ['taxonomy.manage'] })
  })
})

describe('deleteRole', () => {
  it('returns how many holders lost the role', async () => {
    const client = clientReturning({ data: 2, error: null })
    expect(await deleteRole(client, 'custom_1a2b3c4d')).toBe(2)
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_delete_role', { p_code: 'custom_1a2b3c4d' })
  })

  it('throws the server error', async () => {
    await expect(deleteRole(clientReturning({ data: null, error: { code: '42501' } }), 'custom_1a2b3c4d')).rejects.toMatchObject({ code: '42501' })
  })
})

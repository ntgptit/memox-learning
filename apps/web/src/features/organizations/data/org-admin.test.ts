import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { TableState } from '@/shared/lib/table-state'

import { createOrganization, getOrganization, listOrganizationsPage, renameOrganization, setOrgStatus, transferOrgOwner } from './org-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const first: TableState = { search: '', filters: {}, sort: { key: 'name', dir: 'asc' }, page: 1, size: 20 }
const record = { id: 'o1', name: 'A', status: 'active', created_at: '2026-11-01T00:00:00Z', member_count: '4', owners: [{ user_id: 'u1', email: 'a@x.vn', display_name: null }], has_active_owner: false, total: '12' }

describe('listOrganizationsPage', () => {
  it('maps the rows, owners and the "no active owner" flag, with the total of the whole result', async () => {
    const client = clientReturning({ data: [record], error: null })
    const page = await listOrganizationsPage(client, first)
    expect(page).toEqual({
      rows: [{ id: 'o1', name: 'A', status: 'active', createdAt: '2026-11-01T00:00:00Z', memberCount: 4, owners: [{ userId: 'u1', email: 'a@x.vn', displayName: null }], hasActiveOwner: false }],
      total: 12,
    })
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_list_organizations', { p_search: null, p_status: null, p_sort: 'name_asc', p_limit: 20, p_offset: 0 })
  })

  it('maps the table state to the RPC parameters', async () => {
    const client = clientReturning({ data: [], error: null })
    await listOrganizationsPage(client, { search: 'cầu giấy', filters: { state: 'no_owner' }, sort: { key: 'members', dir: 'desc' }, page: 3, size: 50 })
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_list_organizations', { p_search: 'cầu giấy', p_status: 'no_owner', p_sort: 'members_desc', p_limit: 50, p_offset: 100 })
  })

  it('learns the total from the first page when the page asked for is past the end', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [record], error: null })
    expect(await listOrganizationsPage({ rpc } as unknown as SupabaseClient, { ...first, page: 9 })).toEqual({ rows: [], total: 12 })
  })

  it('throws the server error', async () => {
    await expect(listOrganizationsPage(clientReturning({ data: null, error: { code: '42501' } }), first)).rejects.toMatchObject({ code: '42501' })
  })
})

describe('getOrganization', () => {
  it('counts the assignments of each class and keeps the exams', async () => {
    const client = clientReturning({
      data: {
        organization: { id: 'o1', name: 'A', status: 'suspended', created_at: '2026-11-01T00:00:00Z', allow_copy_on_leave: false },
        members: [{ user_id: 'u1', display_name: 'Lan', email: 'a@x.vn', role: 'owner', status: 'active', joined_at: '2026-11-01T00:00:00Z', class_create: true, library_view: true }],
        classes: [{ id: 'c1', name: 'Lớp', student_count: 3, archived_at: null, assignments: [{}, {}, {}] }],
        exams: [{ id: 'e1', code: 'X', title: 'Đề', status: 'draft', archived_at: null, updated_at: '2026-11-02T00:00:00Z' }],
      },
      error: null,
    })
    const org = await getOrganization(client, 'o1')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_get_org', { p_org: 'o1' })
    expect(org).toMatchObject({ status: 'suspended', members: [{ userId: 'u1', role: 'owner' }], classes: [{ id: 'c1', assignmentCount: 3, illustrationKey: null }], exams: [{ code: 'X' }] })
  })

  it('reads the picture of each class, and a value outside the set as null (ADR 0009, C7 vi)', async () => {
    const org = (classes: unknown[]) =>
      getOrganization(
        clientReturning({ data: { organization: { id: 'o1', name: 'A', status: 'active', created_at: '2026-11-01T00:00:00Z' }, members: [], classes, exams: [] }, error: null }),
        'o1',
      )
    const base = { name: 'Lớp', student_count: 1, archived_at: null, assignments: [] }
    const read = await org([{ ...base, id: 'a', illustration_key: 5 }, { ...base, id: 'b', illustration_key: 99 }, { ...base, id: 'c' }])
    expect(read?.classes.map((entry) => entry.illustrationKey)).toEqual([5, null, null])
  })

  it('is null for an unknown organisation, and other refusals are thrown', async () => {
    await expect(getOrganization(clientReturning({ data: null, error: { code: '22023' } }), 'nope')).resolves.toBeNull()
    await expect(getOrganization(clientReturning({ data: null, error: { code: '42501' } }), 'o1')).rejects.toMatchObject({ code: '42501' })
  })
})

describe('changes', () => {
  it('sends trimmed names and e-mails to the by-email RPCs', async () => {
    const client = clientReturning({ data: 'o9', error: null })
    await expect(createOrganization(client, '  Mới ', ' lan@x.vn ')).resolves.toBe('o9')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_create_organization_by_email', { p_name: 'Mới', p_owner_email: 'lan@x.vn' })
    await transferOrgOwner(client, 'o1', ' ha@x.vn')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_transfer_owner_by_email', { p_org: 'o1', p_owner_email: 'ha@x.vn' })
    await setOrgStatus(client, 'o1', 'suspended')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_set_org_status', { p_org: 'o1', p_status: 'suspended' })
    await renameOrganization(client, 'o1', '  Tên mới ')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_rename_organization', { p_org: 'o1', p_name: 'Tên mới' })
  })

  it('throws the refusal (22023: no account with this e-mail)', async () => {
    await expect(createOrganization(clientReturning({ data: null, error: { code: '22023' } }), 'A', 'x@y.vn')).rejects.toMatchObject({ code: '22023' })
  })
})

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { ClassError, createClass } from './class-rpc'
import { addOrgTeacher, leaveOrganization, listMyOrganizations, listOrgMembers, orgsForNewClass, removeOrgMember, setOrgMemberRights, type MyOrganization } from './org-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const member = {
  user_id: 'u2', display_name: 'Cô Lan', role: 'teacher', status: 'active', joined_at: '2026-11-14T00:00:00Z',
  library_view: true, library_create: true, library_edit: false, library_delete: false, class_create: true,
}

describe('organisation rpc data', () => {
  it('reads the teachers of an organisation for its owner', async () => {
    const client = clientReturning({ data: [member], error: null })
    await expect(listOrgMembers(client, 'o1')).resolves.toEqual([
      { userId: 'u2', displayName: 'Cô Lan', role: 'teacher', status: 'active', joinedAt: '2026-11-14T00:00:00Z', libraryView: true, libraryCreate: true, libraryEdit: false, libraryDelete: false, classCreate: true },
    ])
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_list_org_members', { p_org: 'o1' })
  })

  it('says "not allowed" with a type when the caller is not the owner', async () => {
    const failure = listOrgMembers(clientReturning({ data: null, error: { code: '42501', message: 'owner of the organization required' } }), 'o1')
    await expect(failure).rejects.toBeInstanceOf(ClassError)
    await expect(failure).rejects.toMatchObject({ kind: 'not-allowed' })
  })

  it('reads the caller’s organisations and which of them take a new class', async () => {
    const client = clientReturning({
      data: [
        { id: 'o1', name: 'Trung tâm 1', status: 'active', role: 'teacher', member_status: 'active', class_create: true, library_view: true, library_create: false },
        { id: 'o2', name: 'Trung tâm 2', status: 'active', role: 'teacher', member_status: 'suspended', class_create: true, library_view: true, library_create: false },
        { id: 'o3', name: 'Trung tâm 3', status: 'suspended', role: 'owner', member_status: 'active', class_create: true, library_view: true, library_create: true },
        { id: 'o4', name: 'Trung tâm 4', status: 'active', role: 'owner', member_status: 'active', class_create: false, library_view: true, library_create: true },
      ],
      error: null,
    })
    const organizations: MyOrganization[] = await listMyOrganizations(client)
    expect(organizations.map((org) => org.id)).toEqual(['o1', 'o2', 'o3', 'o4'])
    expect(orgsForNewClass(organizations).map((org) => org.id)).toEqual(['o1', 'o4'])
  })

  it('adds, removes and sets the rights of a teacher with the right parameters', async () => {
    const client = clientReturning({ data: 'u9', error: null })
    await expect(addOrgTeacher(client, 'o1', '  lan@example.test ')).resolves.toBe('u9')
    expect(client.rpc).toHaveBeenCalledWith('fc_organizations_add_org_teacher', { p_org: 'o1', p_email: 'lan@example.test' })
    const done = clientReturning({ data: null, error: null })
    await removeOrgMember(done, 'o1', 'u2')
    expect(done.rpc).toHaveBeenCalledWith('fc_organizations_remove_org_member', { p_org: 'o1', p_user: 'u2' })
    await setOrgMemberRights(done, 'o1', 'u2', { libraryView: true, libraryCreate: false, libraryEdit: false, libraryDelete: false, classCreate: true })
    expect(done.rpc).toHaveBeenCalledWith('fc_organizations_set_org_member_rights', {
      p_org: 'o1', p_user: 'u2', p_library_view: true, p_library_create: false, p_library_edit: false, p_library_delete: false, p_class_create: true,
    })
  })

  it('names the refusals of adding and leaving', async () => {
    await expect(addOrgTeacher(clientReturning({ data: null, error: { code: '22023', message: 'no account with this e-mail' } }), 'o1', 'x@example.test')).rejects.toMatchObject({ kind: 'invalid' })
    await expect(leaveOrganization(clientReturning({ data: null, error: { code: '23514', message: 'an organization keeps at least one owner' } }), 'o1')).rejects.toMatchObject({ kind: 'invalid' })
  })

  it('creates a class in an organisation and reads which organisation it belongs to', async () => {
    const client = clientReturning({
      data: { id: 'c1', name: 'Lớp TT', join_code: 'ABCD2345', join_code_enabled: true, archived_at: null, created_at: '2026-11-14T00:00:00Z', student_count: 0, org_id: 'o1', org_name: 'Trung tâm 1' },
      error: null,
    })
    await expect(createClass(client, 'Lớp TT', 'o1')).resolves.toMatchObject({ org: { id: 'o1', name: 'Trung tâm 1' } })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_create_class', { p_name: 'Lớp TT', p_org: 'o1' })
  })
})

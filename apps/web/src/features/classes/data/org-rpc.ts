import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { callClassRpc } from './class-rpc'

export type OrgRole = 'owner' | 'teacher'
export type OrgStatus = 'active' | 'suspended'

export interface MyOrganization {
  id: string
  name: string
  status: OrgStatus
  role: OrgRole
  memberStatus: OrgStatus
  classCreate: boolean
  libraryView: boolean
  libraryCreate: boolean
}

export interface OrgRights {
  libraryView: boolean
  libraryCreate: boolean
  libraryEdit: boolean
  libraryDelete: boolean
  classCreate: boolean
}

export interface OrgMember extends OrgRights {
  userId: string
  displayName: string | null
  role: OrgRole
  status: OrgStatus
  joinedAt: string
}

const role = z.enum(['owner', 'teacher'])
const status = z.enum(['active', 'suspended'])

const myOrganizationSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    status,
    role,
    member_status: status,
    class_create: z.boolean(),
    library_view: z.boolean(),
    library_create: z.boolean(),
  }),
)

const memberSchema = z.array(
  z.object({
    user_id: z.string(),
    display_name: z.string().nullable(),
    role,
    status,
    joined_at: z.string(),
    library_view: z.boolean(),
    library_create: z.boolean(),
    library_edit: z.boolean(),
    library_delete: z.boolean(),
    class_create: z.boolean(),
  }),
)

const nothing = z.unknown()

export async function listMyOrganizations(client: SupabaseClient): Promise<MyOrganization[]> {
  return (await callClassRpc(client, 'fc_organizations_list_my_organizations', undefined, myOrganizationSchema)).map((record) => ({
    id: record.id,
    name: record.name,
    status: record.status,
    role: record.role,
    memberStatus: record.member_status,
    classCreate: record.class_create,
    libraryView: record.library_view,
    libraryCreate: record.library_create,
  }))
}

export async function listOrgMembers(client: SupabaseClient, orgId: string): Promise<OrgMember[]> {
  return (await callClassRpc(client, 'fc_organizations_list_org_members', { p_org: orgId }, memberSchema)).map((record) => ({
    userId: record.user_id,
    displayName: record.display_name,
    role: record.role,
    status: record.status,
    joinedAt: record.joined_at,
    libraryView: record.library_view,
    libraryCreate: record.library_create,
    libraryEdit: record.library_edit,
    libraryDelete: record.library_delete,
    classCreate: record.class_create,
  }))
}

export async function addOrgTeacher(client: SupabaseClient, orgId: string, email: string): Promise<string> {
  return callClassRpc(client, 'fc_organizations_add_org_teacher', { p_org: orgId, p_email: email.trim() }, z.string())
}

export async function removeOrgMember(client: SupabaseClient, orgId: string, userId: string): Promise<void> {
  await callClassRpc(client, 'fc_organizations_remove_org_member', { p_org: orgId, p_user: userId }, nothing)
}

export async function leaveOrganization(client: SupabaseClient, orgId: string): Promise<void> {
  await callClassRpc(client, 'fc_organizations_leave_org', { p_org: orgId }, nothing)
}

export async function setOrgMemberRights(client: SupabaseClient, orgId: string, userId: string, rights: OrgRights): Promise<void> {
  await callClassRpc(
    client,
    'fc_organizations_set_org_member_rights',
    {
      p_org: orgId,
      p_user: userId,
      p_library_view: rights.libraryView,
      p_library_create: rights.libraryCreate,
      p_library_edit: rights.libraryEdit,
      p_library_delete: rights.libraryDelete,
      p_class_create: rights.classCreate,
    },
    nothing,
  )
}

export function orgsForNewClass(organizations: readonly MyOrganization[]): MyOrganization[] {
  return organizations.filter((org) => org.status === 'active' && org.memberStatus === 'active' && (org.role === 'owner' || org.classCreate))
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { illustrationKeyField } from '@/shared/lib/illustration-key-schema'
import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

export type AdminOrgStatus = 'active' | 'suspended'
export type AdminOrgRole = 'owner' | 'teacher'

export interface AdminOrgOwner {
  userId: string
  email: string
  displayName: string | null
}

export interface AdminOrgRow {
  id: string
  name: string
  status: AdminOrgStatus
  createdAt: string
  memberCount: number
  owners: AdminOrgOwner[]
  hasActiveOwner: boolean
}

export interface AdminOrgMember {
  userId: string
  displayName: string | null
  email: string
  role: AdminOrgRole
  status: AdminOrgStatus
  joinedAt: string
  classCreate: boolean
  libraryView: boolean
}

export interface AdminOrgClass {
  id: string
  name: string
  studentCount: number
  archivedAt: string | null
  assignmentCount: number
  illustrationKey: number | null
}

export interface AdminOrgExam {
  id: string
  code: string
  title: string
  status: string
  archivedAt: string | null
  updatedAt: string
}

export interface AdminOrgDetail {
  id: string
  name: string
  status: AdminOrgStatus
  createdAt: string
  members: AdminOrgMember[]
  classes: AdminOrgClass[]
  exams: AdminOrgExam[]
}

const status = z.enum(['active', 'suspended'])

const listSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    status,
    created_at: z.string(),
    member_count: z.coerce.number(),
    owners: z.array(z.object({ user_id: z.string(), email: z.string(), display_name: z.string().nullable() })),
    has_active_owner: z.boolean(),
    total: z.coerce.number(),
  }),
)

const detailSchema = z.object({
  organization: z.object({ id: z.string(), name: z.string(), status, created_at: z.string() }),
  members: z.array(
    z.object({
      user_id: z.string(),
      display_name: z.string().nullable(),
      email: z.string(),
      role: z.enum(['owner', 'teacher']),
      status,
      joined_at: z.string(),
      class_create: z.boolean(),
      library_view: z.boolean(),
    }),
  ),
  classes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      student_count: z.number(),
      archived_at: z.string().nullable(),
      assignments: z.array(z.unknown()),
      illustration_key: illustrationKeyField,
    }),
  ),
  exams: z.array(
    z.object({ id: z.string(), code: z.string(), title: z.string(), status: z.string(), archived_at: z.string().nullable(), updated_at: z.string() }),
  ),
})

export function listOrganizationsPage(client: SupabaseClient, state: TableState): Promise<TablePage<AdminOrgRow>> {
  const fetchRows = async (offset: number, limit: number) => {
    const { data, error } = await client.rpc('fc_organizations_list_organizations', {
      p_search: state.search === '' ? null : state.search,
      p_status: state.filters.state ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return listSchema.parse(data)
  }
  return readTablePage(
    fetchRows,
    state,
    (record): AdminOrgRow => ({
      id: record.id,
      name: record.name,
      status: record.status,
      createdAt: record.created_at,
      memberCount: record.member_count,
      owners: record.owners.map((owner) => ({ userId: owner.user_id, email: owner.email, displayName: owner.display_name })),
      hasActiveOwner: record.has_active_owner,
    }),
    (record) => record.total,
  )
}

export async function getOrganization(client: SupabaseClient, orgId: string): Promise<AdminOrgDetail | null> {
  const { data, error } = await client.rpc('fc_organizations_get_org', { p_org: orgId })
  if (error) {
    if (error.code === '22023' || error.code === '22P02') return null
    throw error
  }
  const record = detailSchema.parse(data)
  return {
    id: record.organization.id,
    name: record.organization.name,
    status: record.organization.status,
    createdAt: record.organization.created_at,
    members: record.members.map((member) => ({
      userId: member.user_id,
      displayName: member.display_name,
      email: member.email,
      role: member.role,
      status: member.status,
      joinedAt: member.joined_at,
      classCreate: member.class_create,
      libraryView: member.library_view,
    })),
    classes: record.classes.map((entry) => ({
      id: entry.id,
      name: entry.name,
      studentCount: entry.student_count,
      archivedAt: entry.archived_at,
      assignmentCount: entry.assignments.length,
      illustrationKey: entry.illustration_key,
    })),
    exams: record.exams.map((exam) => ({ id: exam.id, code: exam.code, title: exam.title, status: exam.status, archivedAt: exam.archived_at, updatedAt: exam.updated_at })),
  }
}

export async function createOrganization(client: SupabaseClient, name: string, ownerEmail: string): Promise<string> {
  const { data, error } = await client.rpc('fc_organizations_create_organization_by_email', { p_name: name.trim(), p_owner_email: ownerEmail.trim() })
  if (error) throw error
  return z.string().parse(data)
}

export async function transferOrgOwner(client: SupabaseClient, orgId: string, ownerEmail: string): Promise<void> {
  const { error } = await client.rpc('fc_organizations_transfer_owner_by_email', { p_org: orgId, p_owner_email: ownerEmail.trim() })
  if (error) throw error
}

export async function setOrgStatus(client: SupabaseClient, orgId: string, next: AdminOrgStatus): Promise<void> {
  const { error } = await client.rpc('fc_organizations_set_org_status', { p_org: orgId, p_status: next })
  if (error) throw error
}

export async function renameOrganization(client: SupabaseClient, orgId: string, name: string): Promise<void> {
  const { error } = await client.rpc('fc_organizations_rename_organization', { p_org: orgId, p_name: name.trim() })
  if (error) throw error
}

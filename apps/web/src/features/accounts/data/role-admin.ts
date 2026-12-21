import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import type { RoleDraft } from '../domain/role-form'
import { DEFAULT_ROLE } from '../domain/role-table'

export interface AdminRole {
  code: string
  name: string
  description: string
  isSystem: boolean
  holderCount: number
  permissions: readonly string[]
}

export interface RoleHolder {
  id: string
  email: string
  displayName: string | null
  grantedAt: string
}

interface RoleRecord {
  code: string
  name: string
  description: string
  is_system: boolean
  holder_count: number | string
}

interface RolePermissionsRecord {
  roles: { code: string; permissions: string[] }[]
}

interface HolderRecord {
  user_id: string
  email: string
  display_name: string | null
  granted_at: string
  total: number | string
}

export async function listRoles(client: SupabaseClient): Promise<AdminRole[]> {
  const [roles, grants] = await Promise.all([client.rpc('fc_accounts_list_roles'), client.rpc('fc_accounts_list_role_permissions')])
  if (roles.error) throw roles.error
  if (grants.error) throw grants.error
  const granted = new Map((grants.data as RolePermissionsRecord).roles.map((role) => [role.code, role.permissions]))
  return (roles.data as RoleRecord[]).map((record) => ({
    code: record.code,
    name: record.name,
    description: record.description,
    isSystem: record.is_system,
    holderCount: Number(record.holder_count),
    permissions: granted.get(record.code) ?? [],
  }))
}

export function listRoleHoldersPage(client: SupabaseClient, state: TableState): Promise<TablePage<RoleHolder>> {
  const fetchRows = async (offset: number, limit: number): Promise<HolderRecord[]> => {
    const { data, error } = await client.rpc('fc_accounts_list_role_holders', {
      p_role: state.filters.role ?? DEFAULT_ROLE,
      p_search: state.search === '' ? null : state.search,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as HolderRecord[]
  }
  return readTablePage(
    fetchRows,
    state,
    (record): RoleHolder => ({ id: record.user_id, email: record.email, displayName: record.display_name, grantedAt: record.granted_at }),
    (record) => record.total,
  )
}

export async function saveRole(client: SupabaseClient, code: string | null, draft: RoleDraft): Promise<string> {
  const { data, error } = await client.rpc('fc_accounts_save_role', { p_code: code, p_name: draft.name, p_description: draft.description, p_permissions: draft.permissions })
  if (error) throw error
  return data as string
}

export async function deleteRole(client: SupabaseClient, code: string): Promise<number> {
  const { data, error } = await client.rpc('fc_accounts_delete_role', { p_code: code })
  if (error) throw error
  return Number(data)
}

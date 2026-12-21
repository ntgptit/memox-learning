import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import type { AccountStatus } from '../domain/user-filter'
import { createdRangeBounds } from '../domain/user-filter'

export interface UserProfileInput {
  displayName: string
  nativeLanguageId: number | null
  learningGoal: string | null
}

export interface AdminUserRow {
  id: string
  email: string
  displayName: string | null
  nativeLanguageId: number | null
  learningGoal: string | null
  createdAt: string
  lastSignInAt: string | null
  status: AccountStatus
  roles: readonly string[]
  isSuperAdmin: boolean
}

export interface AdminUserDetail extends AdminUserRow {
  deactivatedAt: string | null
  deactivationReason: string | null
  deckCount: number
  cardCount: number
  sessionCount: number
  lastStudyAt: string | null
}

interface UserRecord {
  id: string
  email: string
  display_name: string | null
  native_language_id: number | null
  learning_goal: string | null
  created_at: string
  last_sign_in_at: string | null
  status: AccountStatus
  roles: string[] | null
  is_super_admin: boolean
}

interface UserListRecord extends UserRecord {
  total: number | string
}

interface UserDetailRecord extends UserRecord {
  deactivated_at: string | null
  deactivation_reason: string | null
  deck_count: number | string
  card_count: number | string
  session_count: number | string
  last_study_at: string | null
}

function toRow(record: UserRecord): AdminUserRow {
  return {
    id: record.id,
    email: record.email,
    displayName: record.display_name,
    nativeLanguageId: record.native_language_id,
    learningGoal: record.learning_goal,
    createdAt: record.created_at,
    lastSignInAt: record.last_sign_in_at,
    status: record.status,
    roles: record.roles ?? [],
    isSuperAdmin: record.is_super_admin,
  }
}

export function listUsersPage(client: SupabaseClient, state: TableState): Promise<TablePage<AdminUserRow>> {
  const fetchRows = async (offset: number, limit: number): Promise<UserListRecord[]> => {
    const { data, error } = await client.rpc('fc_accounts_list_users', {
      p_search: state.search === '' ? null : state.search,
      p_status: state.filters.status ?? null,
      p_role: state.filters.role ?? null,
      p_limit: limit,
      p_offset: offset,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      ...createdRangeBounds({ from: state.filters.from, to: state.filters.to }),
    })
    if (error) throw error
    return data as UserListRecord[]
  }
  return readTablePage(fetchRows, state, toRow, (record) => record.total)
}

export async function searchUsers(client: SupabaseClient, search: string, limit: number): Promise<AdminUserRow[]> {
  const text = search.trim()
  const { data, error } = await client.rpc('fc_accounts_list_users', { p_search: text === '' ? null : text, p_limit: limit, p_offset: 0, p_sort: 'name_asc' })
  if (error) throw error
  return (data as UserListRecord[]).map(toRow)
}

export async function getUser(client: SupabaseClient, userId: string): Promise<AdminUserDetail | null> {
  const { data, error } = await client.rpc('fc_accounts_get_user', { p_user: userId })
  if (error) throw error
  const [record] = data as UserDetailRecord[]
  if (record === undefined) return null
  return {
    ...toRow(record),
    deactivatedAt: record.deactivated_at,
    deactivationReason: record.deactivation_reason,
    deckCount: Number(record.deck_count),
    cardCount: Number(record.card_count),
    sessionCount: Number(record.session_count),
    lastStudyAt: record.last_study_at,
  }
}

async function call(client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await client.rpc(name, args)
  if (error) throw error
}

export const deactivateUser = (client: SupabaseClient, userId: string, reason: string) => call(client, 'fc_accounts_deactivate_user', { p_user: userId, p_reason: reason })
export const reactivateUser = (client: SupabaseClient, userId: string) => call(client, 'fc_accounts_reactivate_user', { p_user: userId })
export const deleteUser = (client: SupabaseClient, userId: string, email: string, reason: string) => call(client, 'fc_accounts_delete_user', { p_user: userId, p_email: email, p_reason: reason })
export const updateUserProfile = (client: SupabaseClient, userId: string, profile: UserProfileInput) =>
  call(client, 'fc_accounts_update_user_profile', { p_user: userId, p_display_name: profile.displayName, p_native_language_id: profile.nativeLanguageId, p_learning_goal: profile.learningGoal })
export const grantRole = (client: SupabaseClient, userId: string, role: string) => call(client, 'fc_accounts_grant_role', { p_user: userId, p_role: role })
export const revokeRole = (client: SupabaseClient, userId: string, role: string) => call(client, 'fc_accounts_revoke_role', { p_user: userId, p_role: role })

export async function sendPasswordReset(client: SupabaseClient, userId: string, sendLink: (email: string) => Promise<void>): Promise<void> {
  const { data, error } = await client.rpc('fc_accounts_record_password_reset', { p_user: userId })
  if (error) throw error
  await sendLink(data as string)
}


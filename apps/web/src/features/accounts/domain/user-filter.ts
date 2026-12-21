import type { TableSpec } from '@/shared/lib/table-state'

export type AccountStatus = 'active' | 'unconfirmed' | 'deactivated'

export const USER_STATUSES: readonly AccountStatus[] = ['active', 'unconfirmed', 'deactivated']
export const USER_FILTER_ROLES = ['admin', 'editor', 'teacher'] as const

const DAY = /^\d{4}-\d{2}-\d{2}$/

export const USERS_TABLE: TableSpec = {
  filters: [
    { id: 'status', accepts: (value) => (USER_STATUSES as readonly string[]).includes(value) },
    { id: 'role', accepts: (value) => (USER_FILTER_ROLES as readonly string[]).includes(value) },
    { id: 'from', accepts: (value) => DAY.test(value) },
    { id: 'to', accepts: (value) => DAY.test(value) },
  ],
  sortKeys: ['created', 'last_sign_in', 'email', 'name'],
  defaultSort: { key: 'created', dir: 'desc' },
}

export function createdRangeBounds(range: { from?: string | undefined; to?: string | undefined }): { p_created_from?: string; p_created_to?: string } {
  const bounds: { p_created_from?: string; p_created_to?: string } = {}
  if (range.from !== undefined && DAY.test(range.from)) bounds.p_created_from = `${range.from}T00:00:00Z`
  if (range.to !== undefined && DAY.test(range.to)) {
    const next = new Date(`${range.to}T00:00:00Z`)
    if (!Number.isNaN(next.getTime())) {
      next.setUTCDate(next.getUTCDate() + 1)
      bounds.p_created_to = next.toISOString()
    }
  }
  return bounds
}

export const MANAGED_ROLES = ['admin', 'editor', 'teacher'] as const
export type ManagedRole = (typeof MANAGED_ROLES)[number]

export const NAMED_ROLES = ['admin', 'editor', 'teacher', 'super_admin'] as const
export type NamedRole = (typeof NAMED_ROLES)[number]

export function isNamedRole(role: string): role is NamedRole {
  return (NAMED_ROLES as readonly string[]).includes(role)
}

export interface AccountSubject {
  id: string
  isSuperAdmin: boolean
  roles: readonly string[]
}

export function canManageAccount(target: AccountSubject, viewerId: string, viewerCanManageAdmins: boolean, viewerCoversAccount: boolean): boolean {
  return whyNotManageable(target, viewerId, viewerCanManageAdmins, viewerCoversAccount) === null
}

export type ManageBlock = 'self' | 'superAdmin' | 'adminHolder' | 'stronger'

export function whyNotManageable(target: AccountSubject, viewerId: string, viewerCanManageAdmins: boolean, viewerCoversAccount: boolean): ManageBlock | null {
  if (target.id === viewerId) return 'self'
  if (target.isSuperAdmin) return 'superAdmin'
  if (target.roles.includes('admin') && !viewerCanManageAdmins) return 'adminHolder'
  if (!viewerCoversAccount) return 'stronger'
  return null
}

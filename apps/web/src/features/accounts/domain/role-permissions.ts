import { ADMIN_ROLE, SUPER_ADMIN_ROLE } from '@/features/auth'

export const SYSTEM_ROLES = [SUPER_ADMIN_ROLE, ADMIN_ROLE, 'editor', 'teacher'] as const
export type SystemRole = (typeof SYSTEM_ROLES)[number]

export function isSystemRole(code: string): code is SystemRole {
  return (SYSTEM_ROLES as readonly string[]).includes(code)
}

export function canChangeRole(role: string, viewerCanManageAdmins: boolean): boolean {
  if (role === SUPER_ADMIN_ROLE) return false
  if (role === ADMIN_ROLE) return viewerCanManageAdmins
  return true
}

export const PERMISSION_EDITABLE_SYSTEM_ROLES: readonly string[] = ['editor', 'teacher']

export function canEditPermissions(role: { code: string; isSystem: boolean }): boolean {
  return !role.isSystem || PERMISSION_EDITABLE_SYSTEM_ROLES.includes(role.code)
}

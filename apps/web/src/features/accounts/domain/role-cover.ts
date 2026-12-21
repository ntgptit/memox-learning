import { PERMISSION_CODES, type PermissionCode } from '@/features/auth'

const TEACHING_PERMISSION = 'teach.personal'

export interface PermissionGroup {
  module: string
  permissions: PermissionCode[]
}

export function isAdminPermission(code: string): boolean {
  return code !== TEACHING_PERMISSION
}

export function coversPermissions(mine: readonly string[], permissions: readonly string[]): boolean {
  return permissions.every((permission) => !isAdminPermission(permission) || mine.includes(permission))
}

export function coversAccount(mine: readonly string[], roles: readonly string[], permissionsOf: (role: string) => readonly string[]): boolean {
  return roles.every((role) => coversPermissions(mine, permissionsOf(role)))
}

export function assignablePermissions(mine: readonly string[]): PermissionGroup[] {
  const groups: PermissionGroup[] = []
  for (const permission of PERMISSION_CODES) {
    if (!isAdminPermission(permission) || !mine.includes(permission)) continue
    const module = permission.slice(0, permission.indexOf('.'))
    const group = groups.find((entry) => entry.module === module)
    if (group === undefined) groups.push({ module, permissions: [permission] })
    else group.permissions.push(permission)
  }
  return groups
}

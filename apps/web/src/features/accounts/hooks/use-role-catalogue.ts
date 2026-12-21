import { useMemo } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { listRoles, type AdminRole } from '../data/role-admin'

export interface RoleCatalogue {
  status: 'loading' | 'error' | 'ready'
  roles: readonly AdminRole[]
  names: ReadonlyMap<string, string>
}

const NO_ROLES: readonly AdminRole[] = []

export function useRoleCatalogue(): RoleCatalogue {
  const { state } = useServerRead(listRoles, 'the roles')
  const roles = state.status === 'ready' ? state.value : NO_ROLES
  const names = useMemo(() => new Map(roles.filter((role) => !role.isSystem).map((role) => [role.code, role.name])), [roles])
  return { status: state.status, roles, names }
}

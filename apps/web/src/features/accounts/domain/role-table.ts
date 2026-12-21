import type { TableSpec, TableState } from '@/shared/lib/table-state'

export const DEFAULT_ROLE = 'admin'

export const ROLES_TABLE: TableSpec = {
  filters: [{ id: 'role' }],
  sortKeys: ['granted', 'email', 'name'],
  defaultSort: { key: 'granted', dir: 'desc' },
}

export const ROLES_SCOPE = ['role'] as const

export function selectedRole(state: Pick<TableState, 'filters'>): string {
  return state.filters.role ?? DEFAULT_ROLE
}

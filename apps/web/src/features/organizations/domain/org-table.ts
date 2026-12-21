import type { TableSpec } from '@/shared/lib/table-state'

export const ORG_STATES = ['active', 'suspended', 'no_owner'] as const
export type OrgState = (typeof ORG_STATES)[number]

export const ORGS_TABLE: TableSpec = {
  filters: [{ id: 'state', accepts: (value) => (ORG_STATES as readonly string[]).includes(value) }],
  sortKeys: ['name', 'members', 'created'],
  defaultSort: { key: 'name', dir: 'asc' },
}

import type { TableSpec } from '@/shared/lib/table-state'

import { LICENSES, TAG_KINDS } from './content-draft'

export const CONTENT_STATES = ['active', 'archived'] as const

const isState = (value: string) => (CONTENT_STATES as readonly string[]).includes(value)

export const TAGS_TABLE: TableSpec = {
  filters: [{ id: 'kind', accepts: (value) => (TAG_KINDS as readonly string[]).includes(value) }, { id: 'state', accepts: isState }],
  sortKeys: ['kind', 'name', 'slug'],
  defaultSort: { key: 'kind', dir: 'asc' },
}

export const SOURCES_TABLE: TableSpec = {
  filters: [{ id: 'license', accepts: (value) => (LICENSES as readonly string[]).includes(value) }, { id: 'state', accepts: isState }],
  sortKeys: ['name', 'author', 'license'],
  defaultSort: { key: 'name', dir: 'asc' },
}

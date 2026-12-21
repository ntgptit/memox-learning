import type { TableSpec } from '@/shared/lib/table-state'

import { isValidEntityFilter, MEDIA_MODULE_FILTERS, MEDIA_USAGE_FILTERS } from './media-context'
import type { MediaKind } from './media-rules'

export const MEDIA_KINDS: readonly MediaKind[] = ['audio', 'image', 'document', 'video']
export const MEDIA_STATES = ['draft', 'published'] as const

export const MEDIA_TABLE: TableSpec = {
  filters: [
    { id: 'module', accepts: (value) => (MEDIA_MODULE_FILTERS as readonly string[]).includes(value) },
    { id: 'entity', accepts: isValidEntityFilter },
    { id: 'usage', accepts: (value) => (MEDIA_USAGE_FILTERS as readonly string[]).includes(value) },
    { id: 'kind', accepts: (value) => (MEDIA_KINDS as readonly string[]).includes(value) },
    { id: 'state', accepts: (value) => (MEDIA_STATES as readonly string[]).includes(value) },
  ],
  sortKeys: ['created', 'name', 'size'],
  defaultSort: { key: 'created', dir: 'desc' },
}

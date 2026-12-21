import type { TableSpec } from '@/shared/lib/table-state'

import type { StoryStatus } from './story-editing'

export const STORY_STATUSES: readonly StoryStatus[] = ['draft', 'published', 'hidden']

export const STORIES_TABLE: TableSpec = {
  filters: [{ id: 'status', accepts: (value) => (STORY_STATUSES as readonly string[]).includes(value) }],
  sortKeys: ['updated'],
  defaultSort: { key: 'updated', dir: 'desc' },
}

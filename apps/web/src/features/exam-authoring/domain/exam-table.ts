import type { TableSpec } from '@/shared/lib/table-state'

export const EXAM_STATES = ['draft', 'live', 'deleted'] as const
export const EXAM_KINDS = ['test', 'practice'] as const

export function whyNotDeletable(exam: { liveVersion: number | null; deletedAt: string | null }): 'live' | 'deleted' | null {
  if (exam.deletedAt !== null) return 'deleted'
  return exam.liveVersion === null ? null : 'live'
}

export const EXAMS_TABLE: TableSpec = {
  filters: [
    { id: 'state', accepts: (value) => (EXAM_STATES as readonly string[]).includes(value) },
    { id: 'kind', accepts: (value) => (EXAM_KINDS as readonly string[]).includes(value) },
  ],
  sortKeys: ['updated', 'title', 'groups'],
  defaultSort: { key: 'updated', dir: 'desc' },
}

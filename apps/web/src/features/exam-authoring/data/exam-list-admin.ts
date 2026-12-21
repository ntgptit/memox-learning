import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import { examKindOf } from '@/shared/lib/exam-kind'

import type { ExamSummary } from './exam-builder-admin'

interface ExamPageRecord {
  id: string
  code: string
  title: string
  status: ExamSummary['status']
  kind: string
  format_name: string
  blueprint_id: string
  blueprint_version: number
  group_count: number | string
  live_version: number | null
  version_count: number | string
  updated_at: string
  deleted_at?: string | null
  total: number | string
}

export function listExamsPage(client: SupabaseClient, state: TableState): Promise<TablePage<ExamSummary>> {
  const fetchRows = async (offset: number, limit: number): Promise<ExamPageRecord[]> => {
    const { data, error } = await client.rpc('fc_exams_list_exams_page', {
      p_search: state.search === '' ? null : state.search,
      p_state: state.filters.state ?? null,
      p_kind: state.filters.kind ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as ExamPageRecord[]
  }
  return readTablePage(
    fetchRows,
    state,
    (record): ExamSummary => ({
      id: record.id,
      code: record.code,
      title: record.title,
      status: record.status,
      kind: examKindOf(record.kind),
      formatName: record.format_name,
      blueprintId: record.blueprint_id,
      blueprintVersion: record.blueprint_version,
      groupCount: Number(record.group_count),
      liveVersion: record.live_version,
      versionCount: Number(record.version_count),
      updatedAt: record.updated_at,
      deletedAt: record.deleted_at ?? null,
    }),
    (record) => record.total,
  )
}

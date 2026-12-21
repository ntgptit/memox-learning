import type { SqlExecutor } from '@/shared/lib/sql-database'

import { listCachedMediaVersions } from './exam-media-cache'
import { selectDownloadedExamVersions } from './statements'

export const OFFLINE_EXAM_TABLES = ['exam_version_contents', 'exam_version_keys'] as const

export interface OfflineExamSummary {
  versions: number
  mediaVersions: number
  mediaBytes: number
}

export async function readOfflineExamSummary(database: Pick<SqlExecutor, 'getAll'>): Promise<OfflineExamSummary> {
  const rows = await database.getAll<{ version_id: string }>(selectDownloadedExamVersions.sql)
  const media = listCachedMediaVersions()
  return {
    versions: new Set(rows.map((row) => row.version_id)).size,
    mediaVersions: media.length,
    mediaBytes: media.reduce((sum, entry) => sum + entry.bytes, 0),
  }
}

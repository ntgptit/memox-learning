import { queryAll } from '@/infrastructure/powersync/sql-statement'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { isDeviceCoverageComplete } from './ebook-repository'
import { selectEbookDeviceCoverage } from './statements'

export const OFFLINE_EBOOK_TABLES = ['ebook_chapters', 'ebook_chapter_revisions'] as const

export async function countOfflineEbooks(database: Pick<SqlExecutor, 'getAll'>): Promise<number> {
  const rows = await queryAll(database, selectEbookDeviceCoverage, [])
  return rows.filter(isDeviceCoverageComplete).length
}

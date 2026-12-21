import { downloadFile } from '@/shared/lib/download-file'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { csvFileName } from '../domain/csv-export'
import { loadExcelHierarchy, writeHierarchyWorkbook } from './excel-hierarchy'

export async function downloadDeckExcel(database: SqlDatabase, rootId: string): Promise<{categories:number;cards:number}> {
  const tree = await loadExcelHierarchy(database,rootId)
  const bytes = await writeHierarchyWorkbook(tree)
  downloadFile(bytes, csvFileName(tree.categories[0]!.firstName || tree.categories[0]!.secondName).replace(/\.csv$/,'.xlsx'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  return {categories:tree.categories.length,cards:tree.cards.length}
}

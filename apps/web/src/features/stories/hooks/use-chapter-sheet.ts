import { useState } from 'react'

import { useTableFile } from '@/infrastructure/spreadsheet/use-table-file'
import { writeWorkbook } from '@/infrastructure/spreadsheet/workbook'
import { downloadFile } from '@/shared/lib/download-file'
import { newId } from '@/shared/lib/ids'

import { chapterSheetFileName, chapterSheetRows, readChapterSheet, type ChapterSheetRead } from '../domain/chapter-sheet'
import { DEFAULT_LIMITS } from '../domain/story-editing'
import type { EditorBlock } from '../domain/story-editor-blocks'
import type { TranslationLanguage } from '../domain/story-languages'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const SHEET_NAME = 'chapter'

export async function exportChapterSheet(blocks: readonly EditorBlock[], languages: readonly TranslationLanguage[], chapterTitle: string): Promise<void> {
  const bytes = await writeWorkbook(chapterSheetRows(blocks, languages), SHEET_NAME)
  downloadFile(bytes, chapterSheetFileName(chapterTitle), XLSX_TYPE)
}

export function useChapterSheetImport(blocks: readonly EditorBlock[], languages: readonly TranslationLanguage[]) {
  const [result, setResult] = useState<ChapterSheetRead | null>(null)
  const file = useTableFile((rows) => setResult(readChapterSheet(rows, blocks, languages, DEFAULT_LIMITS, newId)))
  return {
    fileName: file.fileName,
    readFailed: file.readFailed,
    result: file.readFailed ? null : result,
    choose: (picked: File) => {
      setResult(null)
      file.read(picked)
    },
  }
}

export type ChapterSheetImport = ReturnType<typeof useChapterSheetImport>

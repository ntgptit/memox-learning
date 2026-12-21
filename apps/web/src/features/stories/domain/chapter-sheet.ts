import { readTable, writeTable, type ColumnMap, type TableError, type TableFormat, type TableRow, type TableWriter } from '@/shared/lib/table-format'

import type { BlockKind } from './story-blocks'
import type { StoryLimits } from './story-editing'
import { BLOCK_KINDS, changeKind, newBlock, withMarkup, type EditorBlock, type TextEditorBlock, type TextKind } from './story-editor-blocks'
import type { TranslationLanguage } from './story-languages'
import { parseMarkup } from './story-markup'

const BASE_COLUMNS = ['id', 'kind', 'text'] as const
const FORBIDDEN_IN_FILE_NAME = /[\\/:*?"<>|]/g

export type ChapterSheetError =
  | { code: 'no_rows' | 'too_many_rows' | 'missing_text_column' }
  | { code: 'unknown_kind' | 'duplicate_id' | 'empty_text' | 'text_too_long' | 'image_not_found' | 'image_kind_mismatch'; row: number }
  | { code: 'translation_too_long'; row: number; language: string }

export interface ChapterSheetSummary {
  kept: number
  added: number
  removed: number
  languages: string[]
  ignoredColumns: string[]
}

export type ChapterSheetRead = { ok: true; blocks: EditorBlock[]; summary: ChapterSheetSummary } | { ok: false; errors: ChapterSheetError[] }

const TABLE_ERRORS: Readonly<Record<TableError, ChapterSheetError['code']>> = { noRows: 'no_rows', tooManyRows: 'too_many_rows', missingColumn: 'missing_text_column', sharedColumn: 'missing_text_column' }

function isTextKind(kind: BlockKind): kind is TextKind {
  return kind === 'text' || kind === 'heading' || kind === 'quote'
}

export function chapterSheetRows(blocks: readonly EditorBlock[], languages: readonly TranslationLanguage[]): string[][] {
  const columns = [...BASE_COLUMNS, ...languages.map((language) => language.code)]
  const textOf = (block: EditorBlock) => (isTextKind(block.kind) ? (block as TextEditorBlock).markup : '')
  const translationOf = (id: number) => (block: EditorBlock) => (isTextKind(block.kind) ? ((block as TextEditorBlock).translations[String(id)] ?? '') : '')
  const cell: Record<string, (block: EditorBlock) => string> = { id: (block) => block.id, kind: (block) => block.kind, text: textOf }
  for (const language of languages) cell[language.code] = translationOf(language.id)
  const writer: TableWriter<string, EditorBlock> = { columns, cell }
  return writeTable(writer, columns, Object.fromEntries(columns.map((column) => [column, column])), blocks)
}

export function chapterSheetFileName(chapterTitle: string): string {
  const name = chapterTitle.replace(FORBIDDEN_IN_FILE_NAME, '-').trim()
  return `${name === '' ? 'chapter' : name}.xlsx`
}

function headerKey(value: string): string {
  return value.replace(/^﻿/, '').trim().toLowerCase()
}

function columnsOf(header: readonly string[], fields: readonly string[]): { map: ColumnMap<string>; ignored: string[] } {
  const map: Record<string, number | null> = Object.fromEntries(fields.map((field) => [field, null]))
  const ignored: string[] = []
  header.forEach((title, column) => {
    const key = headerKey(title)
    if (key === '') return
    const field = fields.find((candidate) => candidate.toLowerCase() === key)
    if (field !== undefined && map[field] === null) map[field] = column
    else ignored.push(title.replace(/^﻿/, '').trim())
  })
  return { map, ignored }
}

interface SheetContext {
  current: ReadonlyMap<string, EditorBlock>
  languages: readonly TranslationLanguage[]
  presentLanguages: readonly TranslationLanguage[]
  limits: StoryLimits
  newId: () => string
}

function withTranslations(block: TextEditorBlock, row: TableRow<string, 'text'>, context: SheetContext): TextEditorBlock {
  const translations: Record<string, string> = { ...block.translations }
  for (const language of context.presentLanguages) {
    const value = row.values[language.code] ?? ''
    if (value === '') delete translations[String(language.id)]
    else translations[String(language.id)] = value
  }
  return { ...block, translations }
}

function rowErrors(row: TableRow<string, 'text'>, rowNumber: number, kind: BlockKind, existing: EditorBlock | undefined, context: SheetContext): ChapterSheetError[] {
  if (kind === 'image') return existing?.kind === 'image' ? [] : [{ code: 'image_not_found', row: rowNumber }]
  if (existing?.kind === 'image') return [{ code: 'image_kind_mismatch', row: rowNumber }]
  if (!isTextKind(kind)) return []
  const errors: ChapterSheetError[] = []
  if (row.missing.includes('text')) errors.push({ code: 'empty_text', row: rowNumber })
  if (parseMarkup(row.values.text ?? '').text.length > context.limits.maxParagraphChars) errors.push({ code: 'text_too_long', row: rowNumber })
  for (const language of context.presentLanguages) {
    if (row.tooLong.includes(language.code)) errors.push({ code: 'translation_too_long', row: rowNumber, language: language.code })
  }
  return errors
}

function blockOf(row: TableRow<string, 'text'>, kind: BlockKind, existing: EditorBlock | undefined, context: SheetContext): EditorBlock {
  if (existing?.kind === 'image') return existing
  const base = existing === undefined ? newBlock(kind, context.newId()) : changeKind(existing, kind)
  if (base.kind === 'image' || base.kind === 'divider') return base
  return withTranslations(withMarkup(base, row.values.text ?? ''), row, context)
}

export function readChapterSheet(
  rows: readonly (readonly string[])[],
  current: readonly EditorBlock[],
  languages: readonly TranslationLanguage[],
  limits: StoryLimits,
  newId: () => string,
): ChapterSheetRead {
  const [header = [], ...body] = rows
  const codes = languages.map((language) => language.code)
  const fields = [...BASE_COLUMNS, ...codes]
  const { map, ignored } = columnsOf(header, fields)
  const filled = body.map((cells, index) => ({ cells, rowNumber: index + 2 })).filter(({ cells }) => cells.some((cell) => cell.trim() !== ''))
  const format: TableFormat<string, 'text'> = { fields, required: ['text'], maxLength: Object.fromEntries(codes.map((code) => [code, limits.maxParagraphChars])), maxRows: Number.POSITIVE_INFINITY }
  const table = readTable(format, filled.map(({ cells }) => cells), map)
  if (!table.ok) return { ok: false, errors: [{ code: TABLE_ERRORS[table.error] } as ChapterSheetError] }

  const context: SheetContext = {
    current: new Map(current.map((block) => [block.id, block])),
    languages,
    presentLanguages: languages.filter((language) => map[language.code] !== null),
    limits,
    newId,
  }
  const errors: ChapterSheetError[] = []
  const seen = new Set<string>()
  const planned: { row: TableRow<string, 'text'>; kind: BlockKind; existing: EditorBlock | undefined }[] = []
  table.rows.forEach((row, index) => {
    const rowNumber = filled[index]?.rowNumber ?? index + 2
    const id = row.values.id ?? ''
    const existing = id === '' ? undefined : context.current.get(id)
    const kind = (row.values.kind ?? '').toLowerCase() || (map.kind === null && existing !== undefined ? existing.kind : 'text')
    if (id !== '' && seen.has(id)) {
      errors.push({ code: 'duplicate_id', row: rowNumber })
      return
    }
    if (id !== '') seen.add(id)
    if (!(BLOCK_KINDS as readonly string[]).includes(kind)) {
      errors.push({ code: 'unknown_kind', row: rowNumber })
      return
    }
    errors.push(...rowErrors(row, rowNumber, kind as BlockKind, existing, context))
    planned.push({ row, kind: kind as BlockKind, existing })
  })
  if (errors.length > 0) return { ok: false, errors }

  const blocks = planned.map(({ row, kind, existing }) => blockOf(row, kind, existing, context))
  const kept = planned.filter(({ existing }) => existing !== undefined).length
  return {
    ok: true,
    blocks,
    summary: { kept, added: planned.length - kept, removed: current.length - kept, languages: context.presentLanguages.map((language) => language.code), ignoredColumns: ignored },
  }
}

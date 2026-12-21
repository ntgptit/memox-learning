import type { AbstractPowerSyncDatabase } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'

import { parseEbookAnswerEventResult } from '@/infrastructure/supabase/ebook-answer-result'

import selectEbookAnswerToUploadSql from './sql/select-ebook-answer-to-upload.sql?raw'
import selectEbookBookProgressToUploadSql from './sql/select-ebook-book-progress-to-upload.sql?raw'
import selectEbookChapterProgressToUploadSql from './sql/select-ebook-chapter-progress-to-upload.sql?raw'
import selectEbookLibraryToUploadSql from './sql/select-ebook-library-to-upload.sql?raw'
import { defineStatement } from './sql-statement'
import type { UploadAction } from './upload-plan'

const selectEbookLibraryToUpload = defineStatement(selectEbookLibraryToUploadSql)
const selectEbookBookProgressToUpload = defineStatement(selectEbookBookProgressToUploadSql)
const selectEbookChapterProgressToUpload = defineStatement(selectEbookChapterProgressToUploadSql)
const selectEbookAnswerToUpload = defineStatement(selectEbookAnswerToUploadSql)

export type EbookUploadAction = Extract<
  UploadAction,
  | { kind: 'saveEbookLibrary' }
  | { kind: 'saveEbookBookProgress' }
  | { kind: 'saveEbookChapterProgress' }
  | { kind: 'saveEbookAnswer' }
>

interface LocalEbookLibraryRow {
  ebook_id: string
  added_at: string | null
  deleted_at: string | null
}

interface LocalEbookBookProgressRow {
  ebook_id: string
  chapter_id: string | null
  page_id: string | null
  block_id: string | null
  read_at: string | null
}

interface LocalEbookChapterProgressRow {
  ebook_id: string
  chapter_id: string
  revision_id: string | null
  page_id: string | null
  block_id: string | null
  char_offset: number | null
  block_position: number | null
  completion_pct: number | null
  read_at: string | null
}

interface LocalEbookAnswerRow {
  ebook_id: string
  chapter_id: string
  revision_id: string
  exercise_version: number
  block_id: string
  item_id: string
  answer_json: string | null
  is_checked: number | boolean | null
  is_correct: number | boolean | null
  client_event_at: string | null
  deleted_at: string | null
  client_event_id: string | null
}

interface CodedError extends Error {
  code: string
}

function permanentDataError(code: string, message: string): CodedError {
  const error = new Error(message) as CodedError
  error.code = code
  return error
}

function parseAnswerJson(raw: string | null): unknown {
  if (raw === null) {
    throw permanentDataError('22023', 'Missing answer_json in user_ebook_answers')
  }
  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw permanentDataError('22P02', 'Invalid JSON in user_ebook_answers.answer_json')
  }
}

function toBoolean(value: number | boolean | null): boolean {
  return value === 1 || value === true
}

function toNullableBoolean(value: number | boolean | null): boolean | null {
  if (value === null) return null
  return value === 1 || value === true
}

function answerEventId(row: LocalEbookAnswerRow): string {
  if (row.client_event_id !== null && row.client_event_id.trim().length > 0) return row.client_event_id
  const kind = row.deleted_at !== null ? 'reset' : toBoolean(row.is_checked) ? 'check' : 'answer'
  return `legacy:${row.client_event_at ?? ''}:${kind}`
}

function assertNonEmptyId(rpcName: string, data: unknown): void {
  if (typeof data !== 'string' || data.length === 0) {
    throw new Error(`Unexpected ${rpcName} result: ${String(data)}`)
  }
}

export async function applyEbookUpload(
  supabase: SupabaseClient,
  database: AbstractPowerSyncDatabase,
  action: EbookUploadAction,
): Promise<void> {
  switch (action.kind) {
    case 'saveEbookLibrary':
      return saveEbookLibrary(supabase, database, action.libraryId)
    case 'saveEbookBookProgress':
      return saveEbookBookProgress(supabase, database, action.progressId)
    case 'saveEbookChapterProgress':
      return saveEbookChapterProgress(supabase, database, action.progressId)
    case 'saveEbookAnswer':
      return saveEbookAnswer(supabase, database, action.answerId)
  }
}

async function saveEbookLibrary(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, libraryId: string): Promise<void> {
  const row = await database.getOptional<LocalEbookLibraryRow>(selectEbookLibraryToUpload.sql, [libraryId])
  if (row === null) return
  const { data, error } = await supabase.rpc('fc_ebooks_upsert_library', {
    p_ebook_id: row.ebook_id,
    p_added_at: row.added_at,
    p_deleted_at: row.deleted_at,
  })
  if (error !== null) throw error
  assertNonEmptyId('fc_ebooks_upsert_library', data)
}

async function saveEbookBookProgress(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, progressId: string): Promise<void> {
  const row = await database.getOptional<LocalEbookBookProgressRow>(selectEbookBookProgressToUpload.sql, [progressId])
  if (row === null) return
  const { data, error } = await supabase.rpc('fc_ebooks_upsert_book_progress', {
    p_ebook_id: row.ebook_id,
    p_chapter_id: row.chapter_id,
    p_page_id: row.page_id,
    p_block_id: row.block_id,
    p_read_at: row.read_at,
  })
  if (error !== null) throw error
  assertNonEmptyId('fc_ebooks_upsert_book_progress', data)
}

async function saveEbookChapterProgress(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, progressId: string): Promise<void> {
  const row = await database.getOptional<LocalEbookChapterProgressRow>(selectEbookChapterProgressToUpload.sql, [progressId])
  if (row === null) return
  const { data, error } = await supabase.rpc('fc_ebooks_upsert_chapter_progress', {
    p_ebook_id: row.ebook_id,
    p_chapter_id: row.chapter_id,
    p_revision_id: row.revision_id,
    p_page_id: row.page_id,
    p_block_id: row.block_id,
    p_char_offset: row.char_offset ?? 0,
    p_block_position: row.block_position ?? 0,
    p_completion_pct: row.completion_pct ?? 0,
    p_read_at: row.read_at,
  })
  if (error !== null) throw error
  assertNonEmptyId('fc_ebooks_upsert_chapter_progress', data)
}

async function saveEbookAnswer(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, answerId: string): Promise<void> {
  const row = await database.getOptional<LocalEbookAnswerRow>(selectEbookAnswerToUpload.sql, [answerId])
  if (row === null) return
  const answerJson = parseAnswerJson(row.answer_json)
  const { data, error } = await supabase.rpc('fc_ebooks_record_answer_event', {
    p_ebook_id: row.ebook_id,
    p_chapter_id: row.chapter_id,
    p_revision_id: row.revision_id,
    p_exercise_version: row.exercise_version,
    p_block_id: row.block_id,
    p_item_id: row.item_id,
    p_answer_json: answerJson,
    p_is_checked: toBoolean(row.is_checked),
    p_is_correct: toNullableBoolean(row.is_correct),
    p_client_event_at: row.client_event_at,
    p_deleted_at: row.deleted_at,
    p_client_event_id: answerEventId(row),
  })
  if (error !== null) throw error
  parseEbookAnswerEventResult(data)
}

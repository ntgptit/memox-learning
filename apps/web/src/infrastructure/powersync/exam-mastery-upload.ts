import type { AbstractPowerSyncDatabase } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'

import selectExamMistakeVaultToUploadSql from './sql/select-exam-mistake-vault-to-upload.sql?raw'
import selectExamTargetToUploadSql from './sql/select-exam-target-to-upload.sql?raw'
import { defineStatement } from './sql-statement'
import type { UploadAction } from './upload-plan'

const selectExamMistakeVaultToUpload = defineStatement(selectExamMistakeVaultToUploadSql)
const selectExamTargetToUpload = defineStatement(selectExamTargetToUploadSql)

export type ExamMasteryUploadAction = Extract<
  UploadAction,
  { kind: 'saveMistakeVault' } | { kind: 'deleteMistakeVault' } | { kind: 'saveExamTarget' } | { kind: 'deleteExamTarget' }
>

interface LocalMistakeVaultRow {
  id: string
  version_id: string
  question_ref: string
  box: number
  wrong_count: number
  streak: number
  next_review_at: string | null
  last_wrong_at: string | null
  last_reviewed_at: string | null
  mastered_at: string | null
  created_at: string | null
  updated_at: string | null
}

interface LocalExamTargetRow {
  id: string
  format_id: string
  target_level: number
  target_score: number | null
  exam_date: string | null
  daily_minutes: number
  updated_at: string | null
}

const SAVED = 'saved'

export async function applyExamMasteryUpload(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, action: ExamMasteryUploadAction): Promise<void> {
  switch (action.kind) {
    case 'saveMistakeVault':
      return saveMistakeVault(supabase, database, action.entryId)
    case 'deleteMistakeVault':
      return deleteById(supabase, 'fc_exams_delete_mistake_vault', action.entryId)
    case 'saveExamTarget':
      return saveExamTarget(supabase, database, action.targetId)
    case 'deleteExamTarget':
      return deleteById(supabase, 'fc_exams_delete_target', action.targetId)
  }
}

async function saveMistakeVault(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, entryId: string): Promise<void> {
  const row = await database.getOptional<LocalMistakeVaultRow>(selectExamMistakeVaultToUpload.sql, [entryId])
  if (row === null) return
  const { data, error } = await supabase.rpc('fc_exams_upsert_mistake_vault', { p_entry: row })
  if (error !== null) throw error
  if (data !== SAVED) throw new Error(`Unexpected fc_exams_upsert_mistake_vault result: ${String(data)}`)
}

async function saveExamTarget(supabase: SupabaseClient, database: AbstractPowerSyncDatabase, targetId: string): Promise<void> {
  const row = await database.getOptional<LocalExamTargetRow>(selectExamTargetToUpload.sql, [targetId])
  if (row === null) return
  const { data, error } = await supabase.rpc('fc_exams_save_target', { p_target: row })
  if (error !== null) throw error
  if (data !== SAVED) throw new Error(`Unexpected fc_exams_save_target result: ${String(data)}`)
}

async function deleteById(supabase: SupabaseClient, routine: 'fc_exams_delete_mistake_vault' | 'fc_exams_delete_target', id: string): Promise<void> {
  const { error } = await supabase.rpc(routine, { p_id: id })
  if (error !== null) throw error
}

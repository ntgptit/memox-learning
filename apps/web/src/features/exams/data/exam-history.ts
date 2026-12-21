import type { SupabaseClient } from '@supabase/supabase-js'

import type { Skill } from '../domain/exam-model'
import type { ProgressPoint } from '../domain/result-summary'

export interface MarkRow {
  versionId: string
  version: number
  ref: string
  number: number
  skill: Skill
  prompt: string
  bookmarked: boolean
  note: string
  reviewAttemptId: string | null
}

interface ProgressRecord {
  attempt_id: string
  exam_title: string
  submitted_at: string
  total_score: number
  max_score: number
  level: number | null
  blueprint_version: number
  scale_version: number
}

export async function getProgress(client: SupabaseClient, formatId: string): Promise<ProgressPoint[]> {
  const { data, error } = await client.rpc('fc_exams_get_my_progress', { p_format: formatId })
  if (error) throw error
  return toProgress(data)
}

export function toProgress(data: unknown): ProgressPoint[] {
  return ((data as ProgressRecord[] | null) ?? []).map((record) => ({
    attemptId: record.attempt_id,
    examTitle: record.exam_title,
    submittedAt: record.submitted_at,
    totalScore: record.total_score,
    maxScore: record.max_score,
    level: record.level,
    blueprintVersion: record.blueprint_version,
    scaleVersion: record.scale_version,
  }))
}

interface MarkRecord {
  version_id: string
  version: number
  question_ref: string
  number: number
  skill: Skill
  prompt: string | null
  bookmarked: boolean
  note: string
  review_attempt_id: string | null
}

export async function listMyMarks(client: SupabaseClient, examId: string): Promise<MarkRow[]> {
  const { data, error } = await client.rpc('fc_exams_list_my_marks', { p_exam: examId })
  if (error) throw error
  return toMarks(data)
}

export function toMarks(data: unknown): MarkRow[] {
  return (data as MarkRecord[]).map((record) => ({
    versionId: record.version_id,
    version: record.version,
    ref: record.question_ref,
    number: record.number,
    skill: record.skill,
    prompt: record.prompt ?? '',
    bookmarked: record.bookmarked,
    note: record.note,
    reviewAttemptId: record.review_attempt_id,
  }))
}

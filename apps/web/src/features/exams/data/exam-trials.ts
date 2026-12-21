import type { SupabaseClient } from '@supabase/supabase-js'

import type { AttemptMode, AttemptPayload, AttemptStatus, Skill } from '../domain/exam-model'
import { parseAttemptPayload } from '../domain/exam-payloads'
import type { AttemptRow } from './exam-catalogue'

export interface TrialRow extends AttemptRow {
  onDraft: boolean
}

interface TrialRecord {
  attempt_id: string
  version_id: string
  version: number
  on_draft: boolean
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  started_at: string
  submitted_at: string | null
  total_score: number | null
  max_score: number | null
  correct_count: number | null
  answered_count: number
  question_count: number
  level: number | null
  duration_ms: number | string | null
}

export async function startTrial(client: SupabaseClient, examId: string, mode: AttemptMode, skill: Skill | null): Promise<AttemptPayload> {
  const { data, error } = await client.rpc('fc_exams_start_trial', { p_exam: examId, p_mode: mode, p_skill: skill })
  if (error) throw error
  return parseAttemptPayload(data)
}

export async function listTrials(client: SupabaseClient, examId: string): Promise<TrialRow[]> {
  const { data, error } = await client.rpc('fc_exams_list_trials', { p_exam: examId })
  if (error) throw error
  return ((data as TrialRecord[] | null) ?? []).map((record) => ({
    attemptId: record.attempt_id,
    examId,
    examTitle: '',
    versionId: record.version_id,
    version: record.version,
    isCurrentVersion: true,
    mode: record.mode,
    skill: record.skill,
    status: record.status,
    startedAt: record.started_at,
    deadlineAt: null,
    submittedAt: record.submitted_at,
    totalScore: record.total_score,
    maxScore: record.max_score,
    correctCount: record.correct_count,
    answeredCount: record.answered_count,
    questionCount: record.question_count,
    level: record.level,
    durationMs: record.duration_ms === null ? null : Number(record.duration_ms),
    onDraft: record.on_draft,
  }))
}

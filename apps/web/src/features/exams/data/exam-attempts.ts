import type { SupabaseClient } from '@supabase/supabase-js'

import { readPublishedMediaUrls } from '@/features/media'

import type { AnswerValue, AttemptMode, AttemptPayload, AttemptResult, AttemptStatus, Skill } from '../domain/exam-model'
import { parseAttemptPayload, parseAttemptResult, parseCheckOutcome, parseSaveStatus, type CheckOutcome, type SaveStatus } from '../domain/exam-payloads'

export const RULE_VIOLATION = '23514'

export function isRuleViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === RULE_VIOLATION
}

export async function startAttempt(client: SupabaseClient, versionId: string, mode: AttemptMode, skill: Skill | null): Promise<AttemptPayload> {
  const { data, error } = await client.rpc('fc_exams_start_attempt', { p_version: versionId, p_mode: mode, p_skill: skill })
  if (error) throw error
  return parseAttemptPayload(data)
}

export async function getAttempt(client: SupabaseClient, attemptId: string): Promise<AttemptPayload> {
  const { data, error } = await client.rpc('fc_exams_get_my_attempt', { p_attempt: attemptId })
  if (error) throw error
  return parseAttemptPayload(data)
}

export async function saveAnswer(client: SupabaseClient, attemptId: string, ref: string, answer: AnswerValue | null, timeMs: number): Promise<SaveStatus> {
  const { data, error } = await client.rpc('fc_exams_save_answer', { p_attempt: attemptId, p_question_ref: ref, p_answer: answer, p_time_ms: Math.round(timeMs) })
  if (error) throw error
  return parseSaveStatus(data)
}

export async function checkAnswer(client: SupabaseClient, attemptId: string, ref: string, answer: AnswerValue, timeMs: number): Promise<CheckOutcome> {
  const { data, error } = await client.rpc('fc_exams_check_answer', { p_attempt: attemptId, p_question_ref: ref, p_answer: answer, p_time_ms: Math.round(timeMs) })
  if (error) throw error
  return parseCheckOutcome(data)
}

export async function submitAttempt(client: SupabaseClient, attemptId: string): Promise<AttemptStatus> {
  const { data, error } = await client.rpc('fc_exams_submit_attempt', { p_attempt: attemptId })
  if (error) throw error
  return (data as { status: AttemptStatus }).status
}

export async function discardAttempt(client: SupabaseClient, attemptId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_discard_attempt', { p_attempt: attemptId })
  if (error) throw error
}

export async function getResult(client: SupabaseClient, attemptId: string): Promise<AttemptResult> {
  const { data, error } = await client.rpc('fc_exams_get_my_result', { p_attempt: attemptId })
  if (error) throw error
  return parseAttemptResult(data)
}

export async function setMark(client: SupabaseClient, versionId: string, ref: string, bookmarked: boolean, note: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_set_mark', { p_version: versionId, p_question_ref: ref, p_bookmarked: bookmarked, p_note: note })
  if (error) throw error
}

export const readMediaUrls = readPublishedMediaUrls

export async function readTrialMediaUrls(client: SupabaseClient, ids: readonly string[]): Promise<Record<string, string>> {
  const published = await readMediaUrls(client, ids)
  const missing = ids.filter((id) => published[id] === undefined)
  const signed = await Promise.all(
    missing.map(async (id) => {
      const { data, error } = (await client.functions.invoke('media', { body: { action: 'read-url', id } })) as { data: unknown; error: unknown }
      const url = (data as { url?: unknown } | null)?.url
      return error === null && typeof url === 'string' ? ([id, url] as const) : null
    }),
  )
  return { ...published, ...Object.fromEntries(signed.filter((entry) => entry !== null)) }
}

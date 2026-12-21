import type { SupabaseClient } from '@supabase/supabase-js'

export type QuestionReportReason = 'wrong_key' | 'typo' | 'audio_issue' | 'image_issue' | 'other'

export const QUESTION_REPORT_REASONS: readonly QuestionReportReason[] = ['wrong_key', 'typo', 'audio_issue', 'image_issue', 'other']

export const MAX_QUESTION_REPORT_DETAIL_LENGTH = 500

export interface QuestionReport {
  versionId: string
  questionRef: string
  reason: QuestionReportReason
  detail?: string
}

export class QuestionReportInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'QuestionReportInputError'
  }
}

export function isQuestionReportReason(value: unknown): value is QuestionReportReason {
  return typeof value === 'string' && (QUESTION_REPORT_REASONS as readonly string[]).includes(value)
}

export async function reportQuestionIssue(client: SupabaseClient, { versionId, questionRef, reason, detail = '' }: QuestionReport): Promise<string> {
  if (!isQuestionReportReason(reason)) throw new QuestionReportInputError('unknown report reason')
  const text = detail.trim()
  if (text.length > MAX_QUESTION_REPORT_DETAIL_LENGTH) throw new QuestionReportInputError('the report detail is too long')
  const { data, error } = await client.rpc('fc_exams_report_question_issue', { p_version_id: versionId, p_question_ref: questionRef, p_reason: reason, p_detail: text })
  if (error) throw error
  if (typeof data !== 'string') throw new Error('the report was not stored')
  return data
}

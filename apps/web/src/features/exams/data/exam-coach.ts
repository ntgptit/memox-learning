import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export type CoachLocale = 'vi' | 'en' | 'ko'
export type CoachSource = 'cache' | 'model' | 'fallback'

export const coachQuotaSchema = z.object({
  isPremium: z.boolean(),
  coachWeeklyLimit: z.number(),
  writingWeeklyLimit: z.number(),
  coachUsed: z.number(),
  writingUsed: z.number(),
  coachRemaining: z.number().nullable(),
  writingRemaining: z.number().nullable(),
})

const payloadSchema = z.object({
  whyWrong: z.string(),
  keyClue: z.string(),
  studyTip: z.string(),
  vocabulary: z.array(z.object({ term: z.string(), meaning: z.string() })),
})

const explanationSchema = z.object({ source: z.enum(['cache', 'model', 'fallback']), payload: payloadSchema, quota: coachQuotaSchema })

export type CoachQuota = z.infer<typeof coachQuotaSchema>
export type CoachPayload = z.infer<typeof payloadSchema>
export type CoachExplanation = z.infer<typeof explanationSchema>

export type CoachErrorCode = 'unauthenticated' | 'not_found' | 'not_revealed' | 'quota_exceeded' | 'conflict' | 'in_flight' | 'invalid_request' | 'unreachable' | 'internal'

const KNOWN_CODES: readonly CoachErrorCode[] = ['unauthenticated', 'not_found', 'not_revealed', 'quota_exceeded', 'conflict', 'in_flight', 'invalid_request', 'unreachable', 'internal']

export class CoachRequestError extends Error {
  readonly code: CoachErrorCode

  constructor(code: CoachErrorCode, message: string) {
    super(message)
    this.name = 'CoachRequestError'
    this.code = code
  }
}

export const EXAM_COACH_FUNCTION = 'exam-coach'

async function failureOf(error: unknown): Promise<CoachRequestError> {
  const context = typeof error === 'object' && error !== null && 'context' in error ? (error as { context: unknown }).context : null
  if (context instanceof Response) {
    const body = (await context.json().catch(() => ({}))) as { error?: { code?: string; message?: string } }
    const code = body.error?.code
    const known = KNOWN_CODES.find((candidate) => candidate === code) ?? 'internal'
    return new CoachRequestError(known, body.error?.message ?? 'The coach request failed.')
  }
  return new CoachRequestError('unreachable', 'The exam coach could not be reached.')
}

export async function callExamCoach(client: SupabaseClient, body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = (await client.functions.invoke(EXAM_COACH_FUNCTION, { body })) as { data: unknown; error: unknown }
  if (error) throw await failureOf(error)
  return data
}

export async function fetchCoachQuota(client: SupabaseClient): Promise<CoachQuota> {
  const { data, error } = await client.rpc('fc_exams_get_coach_quota')
  if (error) throw error
  return coachQuotaSchema.parse(data)
}

export interface CoachQuestionRef {
  attemptId: string
  questionRef: string
  locale: CoachLocale
}

export async function requestCoachExplanation(client: SupabaseClient, { attemptId, questionRef, locale }: CoachQuestionRef): Promise<CoachExplanation> {
  return explanationSchema.parse(await callExamCoach(client, { action: 'explain', attemptId, questionRef, locale }))
}

export function coachHasRoom(quota: CoachQuota): boolean {
  return quota.isPremium || quota.coachRemaining === null || quota.coachRemaining > 0
}

export function writingFeedbackHasRoom(quota: CoachQuota): boolean {
  return quota.isPremium || quota.writingRemaining === null || quota.writingRemaining > 0
}

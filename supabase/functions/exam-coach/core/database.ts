import type { CoachAccess, CoachCacheKey, CoachDatabase, CoachPayload, CoachQuota, UsageReservation, WritingAiRubric, WritingTask } from './coach-types.ts'
import { CoachError, fromSqlState } from './errors.ts'

export interface RpcClient {
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>
}

/** The service-role table operations (index.ts runs them with supabase-js): only the coach cache and the AI rubric. */
export interface ServiceTables {
  readCache(key: CoachCacheKey): Promise<unknown>
  insertCache(key: CoachCacheKey, payload: CoachPayload): Promise<{ code?: string } | null>
  readWriting(userId: string, submissionId: string): Promise<Record<string, unknown> | null>
  updateRubric(submissionId: string, rubric: WritingAiRubric): Promise<void>
}

type Row = Record<string, unknown>

const asRow = (value: unknown): Row => (value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {})
const asText = (value: unknown): string => (typeof value === 'string' ? value : '')
const asCount = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const asLimit = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)

function optionText(option: unknown): string {
  if (typeof option === 'string') return option
  const row = asRow(option)
  return asText(row.body ?? row.text)
}

export function parseAccess(data: unknown): CoachAccess {
  const row = asRow(data)
  if (row.allowed !== true) return { allowed: false, reason: asText(row.reason) || 'not_revealed' }
  const question = asRow(row.question)
  const skill = row.skill === 'listening' ? 'listening' : 'reading'
  return {
    allowed: true,
    versionId: asText(row.versionId),
    questionRef: asText(row.questionRef),
    skill,
    type: row.type === 'fill' ? 'fill' : 'mcq',
    rightAnswer: row.rightAnswer ?? null,
    explanation: asText(row.explanation),
    transcript: typeof row.transcript === 'string' ? row.transcript : null,
    userAnswer: row.userAnswer ?? null,
    isCorrect: row.isCorrect === true,
    question: {
      prompt: asText(question.prompt),
      options: Array.isArray(question.options) ? question.options.map(optionText) : [],
      passage: asText(question.passage),
      instruction: asText(question.instruction),
    },
  }
}

export function parseQuota(data: unknown): CoachQuota {
  const row = asRow(data)
  return {
    isPremium: row.isPremium === true,
    coachWeeklyLimit: asCount(row.coachWeeklyLimit),
    writingWeeklyLimit: asCount(row.writingWeeklyLimit),
    coachUsed: asCount(row.coachUsed),
    writingUsed: asCount(row.writingUsed),
    coachRemaining: asLimit(row.coachRemaining),
    writingRemaining: asLimit(row.writingRemaining),
  }
}

/** A reservation as fc_exams_reserve_coach_usage returns it; a held use of a free learner always says how many are left. */
export function parseReservation(data: unknown): UsageReservation {
  const row = asRow(data)
  const isPremium = row.isPremium === true
  const remaining = asLimit(row.remaining)
  const used = asCount(row.used)
  const limit = asLimit(row.limit)
  if (row.allowed !== true) {
    const duplicate = row.duplicate === true
    return { allowed: false, duplicate, usageId: null, used, remaining: isPremium ? null : duplicate ? (remaining ?? 0) : 0, limit, isPremium }
  }
  const usageId = asText(row.usageId)
  if (usageId === '' || (!isPremium && remaining === null)) throw new CoachError('internal', 'The usage reservation is malformed.')
  return { allowed: true, duplicate: false, usageId, used, remaining: isPremium ? null : remaining, limit, isPremium }
}

export function parseWriting(row: Row | null): WritingTask | null {
  if (row === null) return null
  const prompt = asRow(row.prompt)
  const status = row.status === 'graded' || row.status === 'submitted' ? row.status : 'draft'
  return {
    submissionId: asText(row.id),
    status,
    body: asText(row.body),
    charCount: asCount(row.char_count),
    prompt: {
      taskNumber: asCount(prompt.task_number),
      title: asText(prompt.title),
      prompt: asText(prompt.prompt),
      chartData: prompt.chart_data ?? null,
      minChars: asCount(prompt.min_chars),
      maxChars: asCount(prompt.max_chars),
    },
  }
}

export function createCoachDatabase(userRpc: (token: string) => RpcClient, serviceRpc: RpcClient, tables: ServiceTables): CoachDatabase {
  const run = async (client: RpcClient, name: string, args: Record<string, unknown>): Promise<unknown> => {
    const { data, error } = await client.rpc(name, args)
    if (error !== null) throw fromSqlState(error.code, error.message)
    return data
  }
  const call = (token: string, name: string, args: Record<string, unknown> = {}): Promise<unknown> => run(userRpc(token), name, args)
  return {
    checkAccess: async (token, attemptId, questionRef) => parseAccess(await call(token, 'fc_exams_check_coach_access', { p_attempt_id: attemptId, p_question_ref: questionRef })),
    quota: async (token) => parseQuota(await call(token, 'fc_exams_get_coach_quota')),
    readCache: (key) => tables.readCache(key),
    async writeCache(key, payload) {
      const error = await tables.insertCache(key, payload)
      if (error === null) return 'written'
      if (error.code === '23505') return 'duplicate'
      throw new CoachError('internal', 'The coach cache could not be written.')
    },
    reserveUsage: async (userId, feature, refId) =>
      parseReservation(await run(serviceRpc, 'fc_exams_reserve_coach_usage', { p_user_id: userId, p_feature: feature, p_ref_id: refId })),
    async releaseUsage(usageId) {
      await run(serviceRpc, 'fc_exams_release_coach_usage', { p_usage_id: usageId })
    },
    readWriting: async (userId, submissionId) => parseWriting(await tables.readWriting(userId, submissionId)),
    saveWritingRubric: (submissionId, rubric) => tables.updateRubric(submissionId, rubric),
  }
}

// Edge Function "exam-coach" (WBS-EXM-P3-03, P3-05): the distractor-aware AI coach of a wrong exam answer and the AI rubric of a
// TOPIK II writing. The learner calls it (POST, JSON, {action: 'quota' | 'explain' | 'writing'}) with their own token: access and
// quota are decided by fc_exams_check_coach_access and fc_exams_get_coach_quota run as the learner (an unchecked answer never
// leaves the database); a weekly use is reserved atomically before the model runs and given back when it fails
// (fc_exams_reserve_coach_usage, fc_exams_release_coach_usage), and the cache and the AI rubric are written with the service role
// (supabase/migrations/20261216180000_create_exam_coach_and_writing_studio.sql, 20261216200000_alter_exam_mastery_adversarial_r1.sql). The logic is in core/ (plain TypeScript, tested
// with Node); this file only wires it to Deno, supabase-js and the Anthropic SDK.
//
// Secrets (supabase secrets set ...): EXAM_COACH_ALLOWED_ORIGINS (or MEDIA_ALLOWED_ORIGINS), and optionally ANTHROPIC_API_KEY and
// EXAM_COACH_MODEL. Without ANTHROPIC_API_KEY the coach answers with the deterministic fallback and AI writing feedback is
// unavailable (the app grades writing on the device). SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided
// by the platform.
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { createCoachService, MODEL_DEADLINE_MS } from './core/coach-service.ts'
import type { CoachContext, CoachLlm, CoachLocale, Logger, WritingTask } from './core/coach-types.ts'
import { ConfigError, readConfig, type CoachConfig } from './core/config.ts'
import { createCoachDatabase, type RpcClient, type ServiceTables } from './core/database.ts'
import { createHandler, type UserVerifier } from './core/handler.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
}

const logger: Logger = {
  info: (event, fields) => console.log(JSON.stringify({ level: 'info', event, ...fields })),
  warn: (event, fields) => console.warn(JSON.stringify({ level: 'warn', event, ...fields })),
  error: (event, fields) => console.error(JSON.stringify({ level: 'error', event, ...fields })),
}

const LANGUAGE: Record<CoachLocale, string> = { vi: 'Vietnamese', en: 'English', ko: 'Korean' }

const CoachSchema = z.object({
  whyWrong: z.string(),
  keyClue: z.string(),
  studyTip: z.string(),
  vocabulary: z.array(z.object({ term: z.string(), meaning: z.string() })),
})

const RubricSchema = z.object({
  criteria: z.object({ taskFulfillment: z.number(), coherence: z.number(), vocabularyGrammar: z.number(), mechanics: z.number() }),
  overallPercent: z.number(),
  comments: z.array(z.string()),
})

const COACH_SYSTEM = [
  'You are a TOPIK exam coach. The learner answered one question wrong (or left it blank) after the answer was revealed.',
  'Explain why the chosen option is a trap (the distractor), quote the exact phrase of the transcript or passage that gives the answer away,',
  'give one concrete study tip, and list up to 6 Korean words or expressions from the clue with their meaning.',
  'Write in the language the user message asks for; keep each field to one to three sentences. Never invent content that is not in the material.',
].join(' ')

const WRITING_SYSTEM = [
  'You grade TOPIK II writing (tasks 51 to 54) like a trained rater.',
  'Score each criterion from 0 to 100: taskFulfillment (answers the prompt, length target), coherence (paragraphs, connectors, logic),',
  'vocabularyGrammar (range and accuracy, formal -(으)ㄴ/는다 written style), mechanics (spelling, spacing, punctuation).',
  'overallPercent is their mean. Give up to 6 short, concrete comments in the language the user message asks for.',
].join(' ')

function createClaude(config: CoachConfig): CoachLlm | null {
  if (config.anthropicApiKey === null) return null
  const client = new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 0, timeout: MODEL_DEADLINE_MS })
  return {
    async explain({ locale, grant }: CoachContext) {
      const response = await client.messages.parse(
        {
          model: config.model,
          max_tokens: 4000,
          output_config: { effort: 'medium', format: zodOutputFormat(CoachSchema) },
          system: COACH_SYSTEM,
          messages: [{ role: 'user', content: `Answer in ${LANGUAGE[locale]}.\n${JSON.stringify(grant)}` }],
        },
        { signal: AbortSignal.timeout(MODEL_DEADLINE_MS) },
      )
      if (response.parsed_output === null || response.parsed_output === undefined) throw new Error('no structured coach output')
      return response.parsed_output
    },
    async gradeWriting(task: WritingTask, locale: CoachLocale) {
      const response = await client.messages.parse(
        {
          model: config.model,
          max_tokens: 8000,
          output_config: { effort: 'medium', format: zodOutputFormat(RubricSchema) },
          system: WRITING_SYSTEM,
          messages: [{ role: 'user', content: `Answer in ${LANGUAGE[locale]}.\n${JSON.stringify({ prompt: task.prompt, charCount: task.charCount, body: task.body })}` }],
        },
        { signal: AbortSignal.timeout(MODEL_DEADLINE_MS) },
      )
      if (response.parsed_output === null || response.parsed_output === undefined) throw new Error('no structured rubric output')
      return response.parsed_output
    },
  }
}

function build(): (request: Request) => Promise<Response> {
  const config = readConfig((name) => Deno.env.get(name))
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (url === undefined || anonKey === undefined || serviceKey === undefined) throw new ConfigError(['SUPABASE_URL, SUPABASE_ANON_KEY or SUPABASE_SERVICE_ROLE_KEY is missing'])

  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  // The service-role client never leaves this function; it touches only the coach cache, the usage reservation and the AI rubric.
  const service = createClient(url, serviceKey, options)
  const userRpc = (token: string): RpcClient => createClient(url, anonKey, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } }) as unknown as RpcClient
  const tables: ServiceTables = {
    async readCache(key) {
      const { data, error } = await service
        .from('exam_coach_cache')
        .select('payload')
        .eq('version_id', key.versionId)
        .eq('question_ref', key.questionRef)
        .eq('answer_fingerprint', key.answerFingerprint)
        .eq('locale', key.locale)
        .maybeSingle()
      if (error !== null) throw error
      return data?.payload ?? null
    },
    async insertCache(key, payload) {
      const { error } = await service.from('exam_coach_cache').insert({
        version_id: key.versionId, question_ref: key.questionRef, answer_fingerprint: key.answerFingerprint, locale: key.locale, payload,
      })
      return error
    },
    async readWriting(userId, submissionId) {
      const { data, error } = await service
        .from('exam_writing_submissions')
        .select('id, status, body, char_count, prompt:exam_writing_prompts(task_number, title, prompt, chart_data, min_chars, max_chars)')
        .eq('id', submissionId)
        .eq('user_id', userId)
        .maybeSingle()
      if (error !== null) throw error
      return (data as Record<string, unknown> | null) ?? null
    },
    async updateRubric(submissionId, rubric) {
      const { error } = await service.from('exam_writing_submissions').update({ ai_rubric: rubric }).eq('id', submissionId)
      if (error !== null) throw error
    },
  }
  const verifier: UserVerifier = {
    async verify(token) {
      const { data, error } = await service.auth.getUser(token)
      if (error !== null || data.user === null) return null
      return { id: data.user.id }
    },
  }
  const coach = createCoachService({ db: createCoachDatabase(userRpc, service as unknown as RpcClient, tables), llm: createClaude(config), logger })
  return createHandler({ config, verifier, service: coach, logger })
}

let handler: ((request: Request) => Promise<Response>) | null = null

Deno.serve(async (request) => {
  try {
    handler ??= build()
  } catch (error) {
    // A missing secret is an operator problem: say which setting in the log, nothing to the caller.
    logger.error('exam_coach.not_configured', { problems: error instanceof ConfigError ? error.problems : ['unexpected startup error'] })
    return new Response(JSON.stringify({ error: { code: 'internal', message: 'The exam coach is not configured.' } }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})

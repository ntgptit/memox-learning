import { describe, expect, it, vi } from 'vitest'

import type { CoachService } from './coach-service.ts'
import { parseAccess, parseQuota, parseReservation, parseWriting, createCoachDatabase, type ServiceTables } from './database.ts'
import { readConfig } from './config.ts'
import { CoachError, fromSqlState } from './errors.ts'
import { createHandler } from './handler.ts'

const ATTEMPT = '00000000-0000-4000-8000-0000000000d1'
const ORIGIN = 'https://app.example.test'

function setup(verified: { id: string } | null = { id: 'u1' }) {
  const service: CoachService = {
    quota: vi.fn(async () => ({ isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 0, writingUsed: 0, coachRemaining: 3, writingRemaining: 1 })),
    explain: vi.fn(async () => ({ source: 'fallback' as const, payload: { whyWrong: 'w', keyClue: 'k', studyTip: 's', vocabulary: [] }, quota: {} as never })),
    gradeWriting: vi.fn(async () => {
      throw new CoachError('quota_exceeded', 'used up')
    }),
  }
  const handler = createHandler({ config: { allowedOrigins: [ORIGIN] }, verifier: { verify: vi.fn(async () => verified) }, service, logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } })
  const post = (body: unknown, headers: Record<string, string> = { Authorization: 'Bearer token-1', Origin: ORIGIN }) =>
    handler(new Request('https://fn.test/exam-coach', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  return { handler, service, post }
}

describe('the exam-coach HTTP handler', () => {
  it('explains a question for the verified learner with CORS for an allowed origin', async () => {
    const { post, service } = setup()
    const response = await post({ action: 'explain', attemptId: ATTEMPT.toUpperCase(), questionRef: 'q12', locale: 'ko' })
    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(await response.json()).toMatchObject({ source: 'fallback' })
    expect(service.explain).toHaveBeenCalledWith({ userId: 'u1', token: 'token-1', attemptId: ATTEMPT, questionRef: 'q12', locale: 'ko' })
  })

  it('refuses no token, a bad token, a wrong method, bad fields and unknown actions', async () => {
    expect((await setup().post({ action: 'quota' }, {})).status).toBe(401)
    expect((await setup(null).post({ action: 'quota' })).status).toBe(401)
    const { handler, post } = setup()
    expect((await handler(new Request('https://fn.test', { method: 'GET' }))).status).toBe(405)
    expect((await handler(new Request('https://fn.test', { method: 'OPTIONS', headers: { Origin: ORIGIN } }))).status).toBe(204)
    expect((await post({ action: 'explain', attemptId: 'nope', questionRef: 'q1' })).status).toBe(400)
    expect((await post({ action: 'explain', attemptId: ATTEMPT, questionRef: 'drop table' })).status).toBe(400)
    expect((await post({ action: 'explain', attemptId: ATTEMPT, questionRef: 'q1', locale: 'fr' })).status).toBe(400)
    expect((await post({ action: 'dance' })).status).toBe(400)
    expect((await post('not json')).status).toBe(400)
    expect((await post({ action: 'quota', pad: 'x'.repeat(5000) })).status).toBe(413)
  })

  it('maps service errors to their status and returns the quota', async () => {
    const { post } = setup()
    const spent = await post({ action: 'writing', submissionId: ATTEMPT })
    expect(spent.status).toBe(429)
    expect(await spent.json()).toEqual({ error: { code: 'quota_exceeded', message: 'used up' } })
    expect(await (await post({ action: 'quota' })).json()).toMatchObject({ quota: { coachRemaining: 3 } })
  })
})

describe('the database adapter', () => {
  it('parses the access, quota and writing rows defensively', () => {
    expect(parseAccess({ allowed: false })).toEqual({ allowed: false, reason: 'not_revealed' })
    expect(parseAccess({ allowed: true, versionId: 'v', questionRef: 'q1', skill: 'listening', type: 'mcq', rightAnswer: 1, userAnswer: null, question: { options: [{ body: 'a' }, 'b'] } })).toMatchObject({
      allowed: true, skill: 'listening', rightAnswer: 1, userAnswer: null, explanation: '', transcript: null, isCorrect: false, question: { options: ['a', 'b'], prompt: '' },
    })
    expect(parseAccess({ allowed: true, transcript: '', isCorrect: true })).toMatchObject({ transcript: '', isCorrect: true })
    expect(parseQuota({ isPremium: true, coachRemaining: null, coachUsed: 4 })).toMatchObject({ isPremium: true, coachRemaining: null, coachUsed: 4, writingUsed: 0 })
    expect(parseWriting(null)).toBeNull()
    expect(parseWriting({ id: 's', status: 'submitted', body: 'b', char_count: 1, prompt: { task_number: 54, min_chars: 600, max_chars: 700 } })).toMatchObject({ status: 'submitted', prompt: { taskNumber: 54, minChars: 600 } })
  })

  it('calls the routines as the learner, maps SQL errors and reports a cache race', async () => {
    const rpc = vi.fn(async (name: string) => (name === 'fc_exams_get_coach_quota' ? { data: { coachUsed: 1 }, error: null } : { data: null, error: { code: '22023', message: 'unknown attempt' } }))
    const tables: ServiceTables = { readCache: vi.fn(), insertCache: vi.fn(async () => ({ code: '23505' })), readWriting: vi.fn(async () => null), updateRubric: vi.fn() }
    const tokens: string[] = []
    const serviceRpc = vi.fn(async (name: string) => (name === 'fc_exams_reserve_coach_usage' ? { data: { allowed: true, duplicate: false, usageId: 'x', used: 1, remaining: 2, limit: 3, isPremium: false }, error: null } : { data: true, error: null }))
    const db = createCoachDatabase((token) => (tokens.push(token), { rpc }), { rpc: serviceRpc }, tables)
    await expect(db.quota('t1')).resolves.toMatchObject({ coachUsed: 1 })
    await expect(db.checkAccess('t2', ATTEMPT, 'q1')).rejects.toMatchObject({ code: 'not_found' })
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_check_coach_access', { p_attempt_id: ATTEMPT, p_question_ref: 'q1' })
    expect(tokens).toEqual(['t1', 't2'])
    await expect(db.writeCache({ versionId: 'v', questionRef: 'q1', answerFingerprint: 'none', locale: 'vi' }, { whyWrong: 'w', keyClue: '', studyTip: '', vocabulary: [] })).resolves.toBe('duplicate')
    await expect(db.readWriting('u', 's')).resolves.toBeNull()
    await expect(db.reserveUsage('u', 'coach', 'a:q1')).resolves.toEqual({ allowed: true, duplicate: false, usageId: 'x', used: 1, remaining: 2, limit: 3, isPremium: false })
    expect(serviceRpc).toHaveBeenLastCalledWith('fc_exams_reserve_coach_usage', { p_user_id: 'u', p_feature: 'coach', p_ref_id: 'a:q1' })
    await db.releaseUsage('x')
    expect(serviceRpc).toHaveBeenLastCalledWith('fc_exams_release_coach_usage', { p_usage_id: 'x' })
    expect(tokens).toEqual(['t1', 't2'])
  })

  it('refuses an unfinished mock as not revealed', () => {
    expect(fromSqlState('22023', 'attempt_in_progress')).toMatchObject({ code: 'not_revealed', status: 403 })
    expect(fromSqlState('22023', 'unknown attempt')).toMatchObject({ code: 'not_found' })
  })

  it('reads a reservation and refuses a malformed one', () => {
    expect(parseReservation({ allowed: false, usageId: null, used: 3, remaining: 0, limit: 3 })).toEqual({ allowed: false, duplicate: false, usageId: null, used: 3, remaining: 0, limit: 3, isPremium: false })
    expect(parseReservation({ allowed: false, duplicate: true, usageId: null, used: 1, remaining: 2, limit: 3 })).toEqual({ allowed: false, duplicate: true, usageId: null, used: 1, remaining: 2, limit: 3, isPremium: false })
    expect(parseReservation({ allowed: true, usageId: 'p', used: 9, remaining: null, limit: 3, isPremium: true })).toEqual({ allowed: true, duplicate: false, usageId: 'p', used: 9, remaining: null, limit: 3, isPremium: true })
    expect(() => parseReservation({ allowed: true, usageId: 'f', remaining: null, limit: 3, isPremium: false })).toThrow(CoachError)
    expect(() => parseReservation({ allowed: true, usageId: '', remaining: 1 })).toThrow(CoachError)
  })
})

describe('the configuration', () => {
  it('needs the allowed origins, and runs without a model key', () => {
    expect(() => readConfig(() => undefined)).toThrow(/EXAM_COACH_ALLOWED_ORIGINS/)
    expect(() => readConfig((name) => (name === 'EXAM_COACH_ALLOWED_ORIGINS' ? 'app.example.test' : undefined))).toThrow()
    expect(readConfig((name) => (name === 'MEDIA_ALLOWED_ORIGINS' ? `${ORIGIN}, http://localhost:5173` : undefined))).toEqual({ allowedOrigins: [ORIGIN, 'http://localhost:5173'], anthropicApiKey: null, model: 'claude-opus-5-5' })
    expect(readConfig((name) => (name === 'MEDIA_ALLOWED_ORIGINS' ? `${ORIGIN}/,https://localhost,capacitor://localhost` : undefined)).allowedOrigins).toEqual([ORIGIN, 'https://localhost', 'capacitor://localhost'])
    expect(() => readConfig((name) => (name === 'EXAM_COACH_ALLOWED_ORIGINS' ? '*' : undefined))).toThrow()
    expect(readConfig((name) => ({ EXAM_COACH_ALLOWED_ORIGINS: ORIGIN, ANTHROPIC_API_KEY: ' k ', EXAM_COACH_MODEL: 'claude-sonnet-5-5' })[name])).toMatchObject({ anthropicApiKey: 'k', model: 'claude-sonnet-5-5' })
  })
})

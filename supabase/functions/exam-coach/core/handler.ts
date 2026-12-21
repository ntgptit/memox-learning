import type { CoachService } from './coach-service.ts'
import { COACH_LOCALES, type CoachLocale, type Logger } from './coach-types.ts'
import type { CoachConfig } from './config.ts'
import { CoachError } from './errors.ts'

/** Checks a bearer token with the auth server and says who it belongs to; null when it is not valid. */
export interface UserVerifier {
  verify(token: string): Promise<{ id: string } | null>
}

export interface HandlerDeps {
  config: Pick<CoachConfig, 'allowedOrigins'>
  verifier: UserVerifier
  service: CoachService
  logger: Logger
}

const MAX_BODY_BYTES = 4 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const QUESTION_REF = /^q[0-9]{1,6}$/

type Body = Record<string, unknown>

function corsHeaders(origin: string | null, allowed: readonly string[]): Record<string, string> {
  const headers: Record<string, string> = { Vary: 'Origin' }
  if (origin === null || !allowed.includes(origin)) return headers
  return {
    ...headers,
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
  }
}

function respond(status: number, body: unknown, cors: Record<string, string>): Response {
  const headers = { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers })
}

function idField(body: Body, name: string): string {
  const value = body[name]
  if (typeof value !== 'string' || !UUID.test(value)) throw new CoachError('invalid_request', `${name} must be a UUID.`)
  return value.toLowerCase()
}

function questionRefField(body: Body): string {
  const value = body.questionRef
  if (typeof value !== 'string' || !QUESTION_REF.test(value)) throw new CoachError('invalid_request', 'questionRef is invalid.')
  return value
}

function localeField(body: Body): CoachLocale {
  const value = body.locale ?? 'vi'
  if (typeof value !== 'string' || !(COACH_LOCALES as readonly string[]).includes(value)) throw new CoachError('invalid_request', 'locale must be vi, en or ko.')
  return value as CoachLocale
}

async function readBody(request: Request): Promise<Body> {
  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new CoachError('payload_too_large', 'The request is too large.')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new CoachError('invalid_request', 'The body must be JSON.')
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new CoachError('invalid_request', 'The body must be a JSON object.')
  return parsed as Body
}

function bearer(request: Request): string {
  const header = request.headers.get('Authorization') ?? ''
  const match = /^Bearer\s+(\S+)$/i.exec(header)
  if (match?.[1] === undefined) throw new CoachError('unauthenticated', 'Sign in first.')
  return match[1]
}

/** POST {action: 'quota' | 'explain' | 'writing', ...} with the learner's bearer token; every answer is JSON. */
export function createHandler({ config, verifier, service, logger }: HandlerDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    const cors = corsHeaders(request.headers.get('Origin'), config.allowedOrigins)
    if (request.method === 'OPTIONS') return respond(204, null, cors)
    try {
      if (request.method !== 'POST') throw new CoachError('method_not_allowed', 'Use POST.')
      const token = bearer(request)
      const user = await verifier.verify(token)
      if (user === null) throw new CoachError('unauthenticated', 'Sign in again.')
      const body = await readBody(request)
      switch (body.action) {
        case 'quota':
          return respond(200, { quota: await service.quota(token) }, cors)
        case 'explain':
          return respond(200, await service.explain({ userId: user.id, token, attemptId: idField(body, 'attemptId'), questionRef: questionRefField(body), locale: localeField(body) }), cors)
        case 'writing':
          return respond(200, await service.gradeWriting({ userId: user.id, token, submissionId: idField(body, 'submissionId'), locale: localeField(body) }), cors)
        default:
          throw new CoachError('invalid_request', 'Unknown action.')
      }
    } catch (error) {
      const known = error instanceof CoachError ? error : new CoachError('internal', 'The request could not be completed.', error)
      if (known.code === 'internal') logger.error('coach.failed', { reason: error instanceof Error ? error.message : 'unknown' })
      return respond(known.status, { error: { code: known.code, message: known.message } }, cors)
    }
  }
}

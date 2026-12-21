import type { AdminUsersConfig } from './config.ts'
import { AdminUsersError } from './errors.ts'
import type { AdminUsersService, Logger } from './service.ts'

/** Checks a bearer token with the auth server and says who it belongs to; null when it is not valid. */
export interface UserVerifier {
  verify(token: string): Promise<{ id: string } | null>
}

export interface HandlerDeps {
  config: Pick<AdminUsersConfig, 'allowedOrigins'>
  verifier: UserVerifier
  service: AdminUsersService
  logger: Logger
}

const MAX_BODY_BYTES = 4 * 1024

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
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

async function readBody(request: Request): Promise<Body> {
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw new AdminUsersError('payload_too_large', 'The request is too large.')
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) throw new AdminUsersError('payload_too_large', 'The request is too large.')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new AdminUsersError('invalid_request', 'The body must be JSON.')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new AdminUsersError('invalid_request', 'The body must be a JSON object.')
  return parsed as Body
}

/**
 * The HTTP face of the admin-users function: one POST endpoint with an "action" (today only "invite"). The person is always
 * the one the auth server verified from the bearer token; whether they are an admin is the database's answer, never a claim
 * in the body.
 */
export function createHandler(deps: HandlerDeps): (request: Request) => Promise<Response> {
  const { service, verifier, logger } = deps

  async function actor(request: Request): Promise<string> {
    const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    if (token === undefined) throw new AdminUsersError('unauthenticated', 'Sign in first.')
    const user = await verifier.verify(token)
    if (user === null) throw new AdminUsersError('unauthenticated', 'Your session is not valid.')
    return user.id
  }

  async function dispatch(request: Request): Promise<unknown> {
    const body = await readBody(request)
    const who = await actor(request)
    switch (body.action) {
      case 'invite':
        return service.invite(who, body.email)
      default:
        throw new AdminUsersError('invalid_request', 'Unknown action.')
    }
  }

  return async (request) => {
    const cors = corsHeaders(request.headers.get('origin'), deps.config.allowedOrigins)
    if (request.method === 'OPTIONS') return respond(204, null, cors)
    try {
      if (request.method !== 'POST') throw new AdminUsersError('method_not_allowed', 'Use POST.')
      return respond(200, await dispatch(request), cors)
    } catch (error) {
      if (error instanceof AdminUsersError) {
        if (error.code === 'internal' || error.code === 'unavailable') logger.error('admin_users.request_failed', { code: error.code, reason: error.cause instanceof Error ? error.cause.message : error.message })
        return respond(error.status, { error: { code: error.code, message: error.message } }, cors)
      }
      logger.error('admin_users.unexpected', { reason: error instanceof Error ? error.message : 'unknown' })
      return respond(500, { error: { code: 'internal', message: 'The request could not be completed.' } }, cors)
    }
  }
}

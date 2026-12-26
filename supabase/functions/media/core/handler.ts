import type { MediaConfig } from './config.ts'
import type { MediaEntityType, MediaModule, MediaSpace } from './database.ts'
import { MediaError } from './errors.ts'
import type { Logger, MediaService } from './service.ts'
import type { StoryEditionService } from './story-editions.ts'

/** Checks a bearer token with the auth server and says who it belongs to; null when it is not valid. */
export interface UserVerifier {
  verify(token: string): Promise<{ id: string } | null>
}

export interface HandlerDeps {
  config: Pick<MediaConfig, 'allowedOrigins' | 'cleanupSecret'>
  verifier: UserVerifier
  service: MediaService
  editions: StoryEditionService
  logger: Logger
}

const MAX_BODY_BYTES = 16 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

function stringField(body: Body, name: string, max: number): string {
  const value = body[name]
  if (typeof value !== 'string' || value.trim() === '' || value.length > max) throw new MediaError('invalid_request', `${name} is invalid.`)
  return value
}

function idField(body: Body, name: string): string {
  const value = stringField(body, name, 36)
  if (!UUID.test(value)) throw new MediaError('invalid_request', `${name} must be a UUID.`)
  return value.toLowerCase()
}

/** How many files one `read-urls` call may ask for. */
const MAX_READ_URLS = 200
/** How many files one `publish-batch` call may publish at once. */
const MAX_PUBLISH_BATCH = 50

const VALID_MODULES: readonly MediaModule[] = ['exams', 'stories', 'ebooks', 'curated', 'shared']
const ENTITY_MODULE: Record<MediaEntityType, MediaModule> = {
  exam: 'exams',
  story: 'stories',
  story_chapter: 'stories',
  ebook: 'ebooks',
  ebook_chapter: 'ebooks',
  curated_deck: 'curated',
}

function idListField(body: Body, name: string, max = MAX_READ_URLS): string[] {
  const value = body[name]
  if (!Array.isArray(value) || value.length === 0 || value.length > max) throw new MediaError('invalid_request', `${name} must list 1 to ${max} ids.`)
  return value.map((item) => {
    if (typeof item !== 'string' || !UUID.test(item)) throw new MediaError('invalid_request', `${name} must hold UUIDs.`)
    return item.toLowerCase()
  })
}

function uploadContextFields(body: Body, space: MediaSpace | undefined): { module?: MediaModule; entityType?: MediaEntityType; entityId?: string } {
  const rawModule = body.module
  const rawEntityType = body.entityType
  const rawEntityId = body.entityId
  const hasAny = rawModule !== undefined || rawEntityType !== undefined || rawEntityId !== undefined
  if (!hasAny) return {}
  if (space !== undefined) throw new MediaError('invalid_request', 'module context is only allowed for system uploads.')
  if (typeof rawModule !== 'string' || !(VALID_MODULES as readonly string[]).includes(rawModule)) throw new MediaError('invalid_request', 'module is invalid.')
  const module = rawModule as MediaModule
  if ((rawEntityType === undefined) !== (rawEntityId === undefined)) throw new MediaError('invalid_request', 'entityType and entityId must be provided together.')
  if (rawEntityType === undefined) return { module }
  if (typeof rawEntityType !== 'string' || !(rawEntityType in ENTITY_MODULE)) throw new MediaError('invalid_request', 'entityType is invalid.')
  const entityType = rawEntityType as MediaEntityType
  if (ENTITY_MODULE[entityType] !== module) throw new MediaError('invalid_request', 'entityType does not match module.')
  const entityId = idField(body, 'entityId')
  return { module, entityType, entityId }
}

/** The target space of an upload: absent means the system library. */
function spaceField(body: Body): MediaSpace | undefined {
  const value = body.space
  if (value === undefined || value === 'system') return undefined
  if (value === 'personal' || value === 'avatar') return value
  throw new MediaError('invalid_request', 'space must be "system", "personal" or "avatar".')
}

/** A language id: the smallint key of the languages table. */
function languageIdField(body: Body, name: string): number {
  const value = body[name]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 32767) throw new MediaError('invalid_request', `${name} must be a language id.`)
  return value
}

function sizeField(body: Body): number {
  const value = body.size
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw new MediaError('invalid_request', 'size must be a positive integer.')
  return value
}

async function readBody(request: Request): Promise<Body> {
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw new MediaError('payload_too_large', 'The request is too large.')
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) throw new MediaError('payload_too_large', 'The request is too large.')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new MediaError('invalid_request', 'The body must be JSON.')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new MediaError('invalid_request', 'The body must be a JSON object.')
  return parsed as Body
}

/** Equal strings in time that does not depend on where they first differ. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let difference = a.length ^ b.length
  for (let index = 0; index < Math.max(a.length, b.length); index++) difference |= (a[index] ?? 0) ^ (b[index] ?? 0)
  return difference === 0
}

/**
 * The HTTP face of the media function: one POST endpoint with an "action". The person is always the one the auth server
 * verified from the bearer token; nothing about the caller's role or identity is read from the body.
 */
export function createHandler(deps: HandlerDeps): (request: Request) => Promise<Response> {
  const { service, editions, verifier, logger } = deps

  async function caller(request: Request): Promise<{ id: string; token: string }> {
    const header = request.headers.get('authorization') ?? ''
    const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1]
    if (token === undefined) throw new MediaError('unauthenticated', 'Sign in first.')
    const user = await verifier.verify(token)
    if (user === null) throw new MediaError('unauthenticated', 'Your session is not valid.')
    return { id: user.id, token }
  }

  // The media sweep decides who may run it; the editions bucket is swept after it and can never fail the whole call.
  async function cleanup(who: string | null): Promise<unknown> {
    const report = await service.sweep(who)
    return { ...report, storyEditionOrphansDeleted: await editions.deleteOrphans() }
  }

  async function dispatch(request: Request): Promise<unknown> {
    const body = await readBody(request)
    const action = body.action
    // The scheduler's path: a shared secret instead of a user, for the two housekeeping actions only.
    if ((action === 'cleanup' || action === 'publish-story-editions') && deps.config.cleanupSecret !== null) {
      const given = request.headers.get('x-cleanup-secret')
      if (given !== null && sameSecret(given, deps.config.cleanupSecret)) return action === 'cleanup' ? cleanup(null) : editions.publish(null)
    }
    const { id: who, token } = await caller(request)
    switch (action) {
      case 'upload-url': {
        const space = spaceField(body)
        const context = uploadContextFields(body, space)
        return service.requestUpload(who, { mimeType: stringField(body, 'mimeType', 100), size: sizeField(body), name: stringField(body, 'name', 200), ...(space === undefined ? {} : { space }), ...context })
      }
      case 'complete-upload':
        return service.completeUpload(who, idField(body, 'uploadId'))
      case 'publish':
        return service.publish(who, idField(body, 'id'))
      case 'publish-batch': {
        const rollbackNewOnFailure = body.rollbackNewOnFailure === true
        return service.publishBatch(who, idListField(body, 'ids', MAX_PUBLISH_BATCH), { rollbackNewOnFailure })
      }
      case 'unpublish':
        return service.unpublish(who, idField(body, 'id'))
      case 'delete':
        return service.remove(who, idField(body, 'id'))
      case 'read-url':
        return service.readUrl(who, idField(body, 'id'))
      case 'read-urls':
        return service.readUrls(who, idListField(body, 'ids'))
      case 'cleanup':
        return cleanup(who)
      case 'publish-story-editions':
        return editions.publish(who)
      case 'story-edition-urls':
        // The reader's own token goes to the database, which decides from it what that person may read.
        return editions.urls(token, idListField(body, 'chapterIds'), languageIdField(body, 'languageId'))
      case 'import-provider-avatar':
        return service.importProviderAvatar(who)
      default:
        throw new MediaError('invalid_request', 'Unknown action.')
    }
  }

  return async (request) => {
    const cors = corsHeaders(request.headers.get('origin'), deps.config.allowedOrigins)
    if (request.method === 'OPTIONS') return respond(204, null, cors)
    try {
      if (request.method !== 'POST') throw new MediaError('method_not_allowed', 'Use POST.')
      return respond(200, await dispatch(request), cors)
    } catch (error) {
      if (error instanceof MediaError) {
        // Only an unexpected failure is worth a log line: the rest is the caller's mistake or a rule doing its job.
        if (error.code === 'internal' || error.code === 'storage_unavailable') logger.error('media.request_failed', { code: error.code, reason: error.cause instanceof Error ? error.cause.message : error.message })
        return respond(error.status, { error: { code: error.code, message: error.message, sqlstate: error.sqlstate } }, cors)
      }
      logger.error('media.unexpected', { reason: error instanceof Error ? error.message : 'unknown' })
      return respond(500, { error: { code: 'internal', message: 'The request could not be completed.' } }, cors)
    }
  }
}

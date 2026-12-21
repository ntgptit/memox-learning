import type { MediaDatabase } from './database.ts'
import { isServableMimeType } from './media-types.ts'
import type { Logger } from './service.ts'
import type { ObjectStorage } from './storage.ts'

// Google sign-in: the user's Google picture becomes their profile picture when they have none (docs/product/features/2026-12-17-google-sign-in-design.md,
// GSI-03 to GSI-05). The URL comes from auth.identities through the database, never from the caller; the bytes go through the same checks as an upload.

/** The largest profile picture the avatar space takes (fc_media_begin_upload). */
export const PROVIDER_AVATAR_MAX_BYTES = 1024 * 1024
const FETCH_TIMEOUT_MS = 5000
const ALLOWED_HOST_SUFFIX = '.googleusercontent.com'
const SIZE_SUFFIX = /=s\d+(?:-c)?$/

export type ProviderAvatarResult = { status: 'attached' | 'kept' | 'none' }

/** Where to fetch a Google picture from: https on a googleusercontent.com host only, asked for as a 256 px square. */
export function providerAvatarSource(raw: string): URL | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !url.hostname.endsWith(ALLOWED_HOST_SUFFIX)) return null
  url.pathname = `${url.pathname.replace(SIZE_SUFFIX, '')}=s256-c`
  return url
}

/** The body, or null as soon as it grows past the limit (a missing or false content-length is not trusted). */
async function readCapped(response: Response, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (response.body === null) return new Uint8Array(0)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

export interface ProviderAvatarDeps {
  db: MediaDatabase
  storage: ObjectStorage
  logger: Logger
  fetch: typeof fetch
  newId: () => string
  uploadTtlSeconds: number
  completeUpload: (actor: string, uploadId: string) => Promise<{ assetId: string }>
}

export function createProviderAvatarImport(deps: ProviderAvatarDeps): (actor: string) => Promise<ProviderAvatarResult> {
  const { db, storage, logger } = deps

  async function download(url: URL): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null> {
    let response: Response
    try {
      response = await deps.fetch(url.href, { redirect: 'error', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    } catch {
      logger.warn('media.provider_avatar_unreachable', { status: 0 })
      return null
    }
    if (!response.ok) {
      logger.warn('media.provider_avatar_unreachable', { status: response.status })
      return null
    }
    const mimeType = (response.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    if (!isServableMimeType(mimeType)) {
      logger.warn('media.provider_avatar_refused', { reason: 'type' })
      return null
    }
    const bytes = await readCapped(response, PROVIDER_AVATAR_MAX_BYTES)
    if (bytes === null || bytes.length === 0) {
      logger.warn('media.provider_avatar_refused', { reason: bytes === null ? 'too_large' : 'empty' })
      return null
    }
    return { bytes, mimeType }
  }

  return async (actor) => {
    const raw = await db.providerAvatarUrl(actor)
    if (raw === null) return { status: 'none' }
    const source = providerAvatarSource(raw)
    if (source === null) {
      logger.warn('media.provider_avatar_refused', { reason: 'source' })
      return { status: 'none' }
    }
    const picture = await download(source)
    if (picture === null) return { status: 'none' }
    const id = deps.newId()
    const ticket = await db.beginUpload(actor, { id, mimeType: picture.mimeType, size: picture.bytes.length, name: 'google-avatar', ttlSeconds: deps.uploadTtlSeconds, space: 'avatar' })
    await storage.putObject('draft', ticket.uploadKey, picture.bytes, picture.mimeType)
    const { assetId } = await deps.completeUpload(actor, id)
    const attached = await db.attachProviderAvatar(actor, assetId)
    logger.info('media.provider_avatar_imported', { asset: assetId, attached })
    return { status: attached ? 'attached' : 'kept' }
  }
}

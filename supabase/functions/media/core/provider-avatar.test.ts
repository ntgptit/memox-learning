import { describe, expect, it, vi } from 'vitest'

import type { CdnPurger } from './cdn.ts'
import { MediaError } from './errors.ts'
import { PROVIDER_AVATAR_MAX_BYTES, providerAvatarSource } from './provider-avatar.ts'
import { createMediaService, type Logger } from './service.ts'
import { FakeDatabase, LEARNER } from './testing/fake-database.ts'
import { MemoryStorage } from './testing/memory-storage.ts'

const GOOGLE_URL = 'https://lh3.googleusercontent.com/a/photo=s96-c'
const png = (size: number) => {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return bytes
}

function streamOf(bytes: Uint8Array, chunk = 64 * 1024): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close()
        return
      }
      controller.enqueue(bytes.slice(offset, offset + chunk))
      offset += chunk
    },
  })
}

function world(answer: (url: string, init: RequestInit) => Response | Promise<Response> = () => new Response(streamOf(png(4000)), { headers: { 'content-type': 'image/png' } })) {
  const storage = new MemoryStorage()
  const db = new FakeDatabase()
  const logs: { level: string; event: string; fields?: Record<string, unknown> }[] = []
  const logger: Logger = {
    info: (event, fields) => logs.push({ level: 'info', event, fields }),
    warn: (event, fields) => logs.push({ level: 'warn', event, fields }),
    error: (event, fields) => logs.push({ level: 'error', event, fields }),
  }
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => answer(String(url), init ?? {}))
  const cdn: CdnPurger = { configured: false, purge: () => Promise.resolve('not_configured') }
  let counter = 0
  const service = createMediaService({
    db,
    storage,
    cdn,
    config: { uploadTtlSeconds: 300, readTtlSeconds: 300 },
    logger,
    now: () => new Date('2026-12-17T00:00:00Z'),
    newId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
    fetch: fetchMock as unknown as typeof fetch,
  })
  db.providerAvatars.set(LEARNER, GOOGLE_URL)
  return { service, storage, db, logs, fetchMock }
}

describe('providerAvatarSource', () => {
  it('asks Google for a 256 px square', () => {
    expect(providerAvatarSource(GOOGLE_URL)?.href).toBe('https://lh3.googleusercontent.com/a/photo=s256-c')
    expect(providerAvatarSource('https://lh3.googleusercontent.com/a/photo')?.href).toBe('https://lh3.googleusercontent.com/a/photo=s256-c')
  })

  it('refuses anything that is not https on a googleusercontent.com host', () => {
    expect(providerAvatarSource('http://lh3.googleusercontent.com/a/photo')).toBeNull()
    expect(providerAvatarSource('https://evil.example/a')).toBeNull()
    expect(providerAvatarSource('https://googleusercontent.com.evil.io/a')).toBeNull()
    expect(providerAvatarSource('not a url')).toBeNull()
  })
})

describe('importProviderAvatar', () => {
  it('returns none when there is no Google picture to take', async () => {
    const w = world()
    w.db.providerAvatars.delete(LEARNER)
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'none' })
    expect(w.fetchMock).not.toHaveBeenCalled()
  })

  it('attaches a checked picture through the avatar upload path', async () => {
    const w = world()
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'attached' })
    const assetId = w.db.avatars.get(LEARNER)
    expect(assetId).toBeDefined()
    expect(w.storage.has('draft', `${assetId}.png`)).toBe(true)
    expect(w.storage.has('draft', `uploads/${assetId}`)).toBe(false)
    expect(w.db.tickets.get(assetId ?? '')?.space).toBe('avatar')
  })

  it('returns kept when a picture was set while importing', async () => {
    const w = world()
    w.db.attachLoses.add(LEARNER)
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'kept' })
  })

  it('does not follow redirects and gives up after a timeout', async () => {
    const w = world()
    await w.service.importProviderAvatar(LEARNER)
    const init = w.fetchMock.mock.calls[0]?.[1]
    expect(w.fetchMock.mock.calls[0]?.[0]).toBe('https://lh3.googleusercontent.com/a/photo=s256-c')
    expect(init?.redirect).toBe('error')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('refuses a body over 1 MiB without content-length', async () => {
    const w = world(() => new Response(streamOf(png(PROVIDER_AVATAR_MAX_BYTES + 1)), { headers: { 'content-type': 'image/png' } }))
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'none' })
    expect(w.db.calls).not.toContain('beginUpload')
    expect(w.logs).toContainEqual({ level: 'warn', event: 'media.provider_avatar_refused', fields: { reason: 'too_large' } })
  })

  it('refuses a type the media rules do not serve', async () => {
    const w = world(() => new Response(streamOf(png(4000)), { headers: { 'content-type': 'image/svg+xml' } }))
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'none' })
    expect(w.db.calls).not.toContain('beginUpload')
  })

  it('returns none and logs without the URL when Google does not answer', async () => {
    const w = world(() => new Response(null, { status: 404 }))
    expect(await w.service.importProviderAvatar(LEARNER)).toEqual({ status: 'none' })
    const failed = await world(() => Promise.reject(new DOMException('timed out', 'TimeoutError')))
    expect(await failed.service.importProviderAvatar(LEARNER)).toEqual({ status: 'none' })
    expect(w.logs).toContainEqual({ level: 'warn', event: 'media.provider_avatar_unreachable', fields: { status: 404 } })
    expect(failed.logs).toContainEqual({ level: 'warn', event: 'media.provider_avatar_unreachable', fields: { status: 0 } })
    expect(JSON.stringify([...w.logs, ...failed.logs])).not.toContain('googleusercontent')
  })

  it('rejects a body whose content is not the picture it claims to be', async () => {
    const w = world(() => new Response(streamOf(new TextEncoder().encode('<html>hi</html>')), { headers: { 'content-type': 'image/png' } }))
    const error = await w.service.importProviderAvatar(LEARNER).then(() => null, (failure: unknown) => failure)
    expect(error).toBeInstanceOf(MediaError)
    expect((error as MediaError).code).toBe('rejected')
    expect(w.db.avatars.has(LEARNER)).toBe(false)
  })

  it('attaches once when two imports run together', async () => {
    const w = world()
    const results = await Promise.all([w.service.importProviderAvatar(LEARNER), w.service.importProviderAvatar(LEARNER)])
    expect(results.map((result) => result.status).sort()).toEqual(['attached', 'kept'])
    expect(w.db.avatars.size).toBe(1)
  })
})

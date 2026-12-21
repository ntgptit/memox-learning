import { describe, expect, it, vi } from 'vitest'

import type { CdnPurger } from './cdn.ts'
import { fromSqlState, MediaError } from './errors.ts'
import { createMediaService, type Logger } from './service.ts'
import { StorageError } from './storage.ts'
import { EDITOR, FakeDatabase, LEARNER, OTHER_EDITOR, RULES } from './testing/fake-database.ts'
import { MemoryStorage } from './testing/memory-storage.ts'

const MINUTE = 60 * 1000

function world(options: { purge?: 'ok' | 'fails' | 'none' } = {}) {
  const clock = { now: new Date('2026-11-11T00:00:00Z') }
  const storage = new MemoryStorage(() => clock.now)
  const db = new FakeDatabase(() => clock.now)
  const logs: { level: string; event: string; fields?: Record<string, unknown> }[] = []
  const logger: Logger = {
    info: (event, fields) => logs.push({ level: 'info', event, fields }),
    warn: (event, fields) => logs.push({ level: 'warn', event, fields }),
    error: (event, fields) => logs.push({ level: 'error', event, fields }),
  }
  const purge = vi.fn(async (_urls: string[]) => {
    if (options.purge === 'fails') throw new Error('Cloudflare is down')
    return 'purged' as const
  })
  const cdn: CdnPurger = options.purge === 'none' ? { configured: false, purge: () => Promise.resolve('not_configured') } : { configured: true, purge }
  let counter = 0
  const service = createMediaService({
    db,
    storage,
    cdn,
    config: { uploadTtlSeconds: 300, readTtlSeconds: 300 },
    logger,
    now: () => clock.now,
    newId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
  })
  return { service, storage, db, logs, purge, clock }
}

type World = ReturnType<typeof world>

const text = (value: string) => new TextEncoder().encode(value)
function filled(head: Uint8Array, size: number): Uint8Array {
  const bytes = new Uint8Array(size)
  bytes.set(head)
  return bytes
}
const mp3 = (size: number) => filled(text('ID3\u0004\u0000'), size)
const png = (size: number) => filled(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), size)

/** Opens an upload and puts the bytes where the browser would have PUT them. */
async function upload(w: World, options: { actor?: string; mime?: string; declared?: number; bytes?: Uint8Array; storedType?: string } = {}) {
  const bytes = options.bytes ?? mp3(1000)
  const grant = await w.service.requestUpload(options.actor ?? EDITOR, { mimeType: options.mime ?? 'audio/mpeg', size: options.declared ?? bytes.length, name: 'lesson 1.mp3' })
  w.storage.put('draft', `uploads/${grant.uploadId}`, bytes, { contentType: options.storedType ?? options.mime ?? 'audio/mpeg' })
  return grant.uploadId
}

async function registered(w: World, options: Parameters<typeof upload>[1] = {}) {
  const id = await upload(w, options)
  await w.service.completeUpload(options.actor ?? EDITOR, id)
  return id
}

const rejectsWith = async (promise: Promise<unknown>, code: string) => {
  const error = await promise.then(() => null, (failure: unknown) => failure)
  expect(error).toBeInstanceOf(MediaError)
  expect((error as MediaError).code).toBe(code)
}

describe('requestUpload', () => {
  it('opens a ticket and presigns the quarantine key of the draft bucket with the declared type and a short expiry', async () => {
    const w = world()
    const grant = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1000, name: 'a.mp3' })
    expect(grant.uploadId).toBe('00000000-0000-4000-8000-000000000001')
    expect(grant.upload.method).toBe('PUT')
    expect(grant.upload.headers).toEqual({ 'Content-Type': 'audio/mpeg' })
    expect(grant.upload.expiresAt).toBe('2026-11-11T00:05:00.000Z')
    expect(w.storage.presigned).toEqual([{ operation: 'upload', bucket: 'draft', key: `uploads/${grant.uploadId}`, contentType: 'audio/mpeg', expiresSeconds: 300 }])
  })

  it('chooses the id and the key itself: nothing from the browser names the object', async () => {
    const w = world()
    const first = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1, name: '../../etc/passwd' })
    const second = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1, name: '../../etc/passwd' })
    expect(first.uploadId).not.toBe(second.uploadId)
    expect(w.storage.presigned.every((request) => /^uploads\/[0-9a-f-]{36}$/.test(request.key))).toBe(true)
  })

  it.each([
    ['a learner', LEARNER, 'audio/mpeg', 1000, 'forbidden'],
    ['an unknown type', EDITOR, 'text/html', 1000, 'rule_violation'],
    ['an image over 5 MB', EDITOR, 'image/png', 5 * 1024 * 1024 + 1, 'rule_violation'],
    ['a video over 100 MB', EDITOR, 'video/mp4', 100 * 1024 * 1024 + 1, 'rule_violation'],
    ['an empty file', EDITOR, 'audio/mpeg', 0, 'rule_violation'],
  ])('refuses %s without issuing a URL', async (_label, actor, mime, size, code) => {
    const w = world()
    await rejectsWith(w.service.requestUpload(actor, { mimeType: mime, size, name: 'a' }), code)
    expect(w.storage.presigned).toHaveLength(0)
    expect(w.db.tickets.size).toBe(0)
  })

  it('accepts the largest allowed video', async () => {
    const w = world()
    await expect(w.service.requestUpload(EDITOR, { mimeType: 'video/webm', size: 100 * 1024 * 1024, name: 'clip.webm' })).resolves.toMatchObject({ kind: 'video' })
  })

  it('reports a storage outage as retryable and leaves the ticket to expire', async () => {
    const w = world()
    w.storage.failNext('presignUpload')
    await rejectsWith(w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1, name: 'a' }), 'storage_unavailable')
  })

  it('limits the open uploads of one person', async () => {
    const w = world()
    for (let index = 0; index < 20; index++) await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1, name: 'a' })
    await rejectsWith(w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1, name: 'a' }), 'too_many')
    await expect(w.service.requestUpload(OTHER_EDITOR, { mimeType: 'audio/mpeg', size: 1, name: 'a' })).resolves.toBeDefined()
  })
})

describe('completeUpload: a valid file', () => {
  it('verifies the stored file, moves it to its final key and registers it', async () => {
    const w = world()
    const id = await upload(w)
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
    expect(w.db.assets.get(id)).toMatchObject({ objectPath: `${id}.mp3`, status: 'draft' })
    expect(w.storage.has('draft', `${id}.mp3`)).toBe(true)
    expect(w.storage.get('draft', `${id}.mp3`)).toMatchObject({ contentType: 'audio/mpeg', cacheControl: 'private, no-store' })
    expect(w.storage.has('draft', `uploads/${id}`)).toBe(false) // the quarantine copy is gone
    expect(w.storage.has('public', `${id}.mp3`)).toBe(false) // a draft is never public
  })

  it('is idempotent: a repeat answers the same and does not register or copy again', async () => {
    const w = world()
    const id = await registered(w)
    const copies = w.db.calls.filter((call) => call === 'completeUpload').length
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
    expect(w.db.calls.filter((call) => call === 'completeUpload')).toHaveLength(copies)
    expect(w.db.assets.size).toBe(1)
  })

  it('reports a repeat for a file that has vanished instead of pretending', async () => {
    const w = world()
    const id = await registered(w)
    w.storage.blobs.delete(`draft/${id}.mp3`)
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'conflict')
  })

  it('accepts a type R2 stored with parameters and different letter case', async () => {
    const w = world()
    const id = await upload(w, { storedType: 'Audio/MPEG; charset=binary' })
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
  })

  it('accepts an mp4 container as an audio/mp4 or a video/mp4 file', async () => {
    const w = world()
    const ftyp = filled(new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]), 2000)
    const video = await upload(w, { mime: 'video/mp4', bytes: ftyp })
    await expect(w.service.completeUpload(EDITOR, video)).resolves.toEqual({ assetId: video })
  })
})

describe('completeUpload: a file that is not what it says', () => {
  it('rejects HTML declared as a PNG: no asset, no final object, the quarantine copy removed', async () => {
    const w = world()
    const id = await upload(w, { mime: 'image/png', bytes: text('<html><script>alert(1)</script></html>') })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.assets.size).toBe(0)
    expect(w.db.tickets.get(id)).toMatchObject({ status: 'failed', failure: 'content_mismatch' })
    expect(w.storage.keys('draft')).toEqual([])
    expect(w.storage.keys('public')).toEqual([])
  })

  it('rejects a JPEG declared as a PNG', async () => {
    const w = world()
    const id = await upload(w, { mime: 'image/png', bytes: filled(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 500) })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.tickets.get(id)?.failure).toBe('content_mismatch')
  })

  it('rejects a file larger than declared, even when it is under the limit, without copying it', async () => {
    const w = world()
    const id = await upload(w, { declared: 1000, bytes: mp3(5000) })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.tickets.get(id)?.failure).toBe('size_mismatch')
    expect(w.storage.keys('draft')).toEqual([])
  })

  it('rejects an oversize upload by its stored size without downloading it, whatever it declared', async () => {
    const w = world()
    const id = await upload(w, { mime: 'image/png', declared: 1000, bytes: png(6 * 1024 * 1024) })
    const reads = vi.spyOn(w.storage, 'readRange')
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(reads).not.toHaveBeenCalled()
    expect(w.db.tickets.get(id)?.failure).toBe('too_large')
    expect(w.storage.keys('draft')).toEqual([])
  })

  it('rejects a stored content type that differs from the ticket', async () => {
    const w = world()
    const id = await upload(w, { storedType: 'text/html' })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.tickets.get(id)?.failure).toBe('type_mismatch')
  })

  it('rejects an empty object', async () => {
    const w = world()
    const id = await upload(w, { declared: 10, bytes: new Uint8Array(0) })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.tickets.get(id)?.failure).toBe('empty')
  })

  it('keeps a rejected ticket rejected: a later call with a fixed file does not resurrect it', async () => {
    const w = world()
    const id = await upload(w, { mime: 'image/png', bytes: text('not a png') })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    w.storage.put('draft', `uploads/${id}`, png(9), { contentType: 'image/png' })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.assets.size).toBe(0)
  })

  it('queues the deletion when the bad file cannot be removed right now', async () => {
    const w = world()
    const id = await upload(w, { mime: 'image/png', bytes: text('not a png') })
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { key: `uploads/${id}` })
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'rejected')
    expect(w.db.tasks).toEqual([expect.objectContaining({ kind: 'delete_private_object', objectKey: `uploads/${id}`, done: false })])
  })
})

describe('completeUpload: access and ordering', () => {
  it('does not let another person complete, nor a learner', async () => {
    const w = world()
    const id = await upload(w)
    await rejectsWith(w.service.completeUpload(OTHER_EDITOR, id), 'forbidden')
    await rejectsWith(w.service.completeUpload(LEARNER, id), 'forbidden')
    expect(w.db.assets.size).toBe(0)
  })

  it('answers "not ready" when the browser has not uploaded yet, and works once it has', async () => {
    const w = world()
    const grant = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 1000, name: 'a.mp3' })
    await rejectsWith(w.service.completeUpload(EDITOR, grant.uploadId), 'not_ready')
    expect(w.db.tickets.get(grant.uploadId)?.status).toBe('pending')
    w.storage.put('draft', `uploads/${grant.uploadId}`, mp3(1000), { contentType: 'audio/mpeg' })
    await expect(w.service.completeUpload(EDITOR, grant.uploadId)).resolves.toEqual({ assetId: grant.uploadId })
  })

  it('answers not found for an unknown upload', async () => {
    await rejectsWith(world().service.completeUpload(EDITOR, '00000000-0000-4000-8000-00000000ffff'), 'not_found')
  })

  it('survives an R2 outage while copying: nothing is registered and a retry succeeds', async () => {
    const w = world()
    const id = await upload(w)
    w.storage.failNext('copy')
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'storage_unavailable')
    expect(w.db.assets.size).toBe(0)
    expect(w.db.tickets.get(id)?.status).toBe('pending')
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
  })

  it('survives a database failure after the copy: the retry registers the file once', async () => {
    const w = world()
    const id = await upload(w)
    w.db.failNext('completeUpload', new Error('connection lost'))
    await rejectsWith(w.service.completeUpload(EDITOR, id), 'internal')
    expect(w.storage.has('draft', `${id}.mp3`)).toBe(true) // the copy is harmless: no asset points at it yet, the sweeper reclaims it
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
    expect(w.db.assets.size).toBe(1)
  })

  it('succeeds even if the quarantine copy cannot be deleted (the sweeper does it later)', async () => {
    const w = world()
    const id = await upload(w)
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { key: `uploads/${id}` })
    await expect(w.service.completeUpload(EDITOR, id)).resolves.toEqual({ assetId: id })
    expect(w.storage.has('draft', `uploads/${id}`)).toBe(true)
    expect(w.logs.some((entry) => entry.event === 'media.quarantine_left')).toBe(true)
  })
})

describe('a MIME type a browser would run', () => {
  const html = { mimeType: 'text/html', kind: 'image', extension: 'png', maxBytes: 5 * 1048576, sniffFormat: 'png' } as const

  it('is refused before a ticket opens, even when a database without the table check has a rule for it', async () => {
    RULES.push(html)
    try {
      const w = world()
      await rejectsWith(w.service.requestUpload(EDITOR, { mimeType: 'text/html', size: 100, name: 'a.png' }), 'rule_violation')
      expect(w.db.calls).not.toContain('beginUpload')
      expect(w.storage.presigned).toEqual([])
    } finally {
      RULES.splice(RULES.indexOf(html), 1)
    }
  })

  it('says the type is no longer allowed when an admin deleted it while the upload was starting', async () => {
    const w = world()
    w.db.failNext('beginUpload', fromSqlState('23503', 'insert on media_uploads violates foreign key constraint'))
    const error = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 100, name: 'a.mp3' }).then(() => null, (failure: unknown) => failure)
    expect(error).toMatchObject({ code: 'rule_violation', message: 'This file type is not allowed.' })
  })

  it('is not completed into a file, even with a PNG signature', async () => {
    RULES.push(html)
    try {
      const w = world()
      const id = '00000000-0000-4000-8000-00000000c0de'
      const ticket = await w.db.beginUpload(EDITOR, { id, mimeType: 'text/html', size: 100, name: 'a.png', ttlSeconds: 300 })
      w.storage.put('draft', ticket.uploadKey, png(100), { contentType: 'text/html' })
      await rejectsWith(w.service.completeUpload(EDITOR, id), 'rule_violation')
      expect(w.db.assets.has(id)).toBe(false)
    } finally {
      RULES.splice(RULES.indexOf(html), 1)
    }
  })

  it('is not completed into a file when its rule names an extension of another format', async () => {
    const page = { mimeType: 'audio/ogg', kind: 'audio', extension: 'html', maxBytes: 5 * 1048576, sniffFormat: 'ogg' } as const
    RULES.push(page)
    try {
      const w = world()
      const id = '00000000-0000-4000-8000-00000000c0df'
      const ticket = await w.db.beginUpload(EDITOR, { id, mimeType: 'audio/ogg', size: 100, name: 'a.ogg', ttlSeconds: 300 })
      w.storage.put('draft', ticket.uploadKey, png(100), { contentType: 'audio/ogg' })
      await rejectsWith(w.service.completeUpload(EDITOR, id), 'rule_violation')
      expect(w.db.assets.has(id)).toBe(false)
      expect(w.storage.has('draft', `${id}.html`)).toBe(false)
    } finally {
      RULES.splice(RULES.indexOf(page), 1)
    }
  })

  it('is never copied to the public bucket', async () => {
    const w = world()
    const id = await registered(w, { mime: 'image/png', bytes: png(1000) })
    const asset = w.db.assets.get(id)
    if (asset === undefined) throw new Error('no asset')
    w.db.assets.set(id, { ...asset, mimeType: 'text/html' })
    await rejectsWith(w.service.publish(EDITOR, id), 'rule_violation')
    expect(w.storage.keys('public')).toEqual([])
    expect(w.db.assets.get(id)?.status).toBe('draft')
  })
})

describe('publish', () => {
  it('copies the file to the public bucket with a cache lifetime, then publishes it', async () => {
    const w = world()
    const id = await registered(w)
    await expect(w.service.publish(EDITOR, id)).resolves.toEqual({ id, url: `https://media.test/${id}.mp3` })
    expect(w.storage.get('public', `${id}.mp3`)).toMatchObject({ contentType: 'audio/mpeg', cacheControl: 'public, max-age=3600' })
    expect(w.db.assets.get(id)).toMatchObject({ status: 'published' })
  })

  it('refuses a learner and an unknown file, touching nothing in R2', async () => {
    const w = world()
    const id = await registered(w)
    await rejectsWith(w.service.publish(LEARNER, id), 'forbidden')
    await rejectsWith(w.service.publish(EDITOR, '00000000-0000-4000-8000-00000000ffff'), 'not_found')
    expect(w.storage.keys('public')).toEqual([])
  })

  it('does not publish when the draft object has gone missing', async () => {
    const w = world()
    const id = await registered(w)
    w.storage.blobs.delete(`draft/${id}.mp3`)
    await rejectsWith(w.service.publish(EDITOR, id), 'conflict')
    expect(w.db.assets.get(id)?.status).toBe('draft')
    expect(w.storage.keys('public')).toEqual([])
  })

  it('removes the public copy when the database refuses the publication that followed it', async () => {
    const w = world()
    const id = await registered(w)
    w.db.failNext('commitPublish', new Error('connection lost'))
    await rejectsWith(w.service.publish(EDITOR, id), 'internal')
    expect(w.db.assets.get(id)?.status).toBe('draft')
    expect(w.storage.has('public', `${id}.mp3`)).toBe(false)
  })

  it('queues the removal when the compensation itself fails, so the copy is not forgotten', async () => {
    const w = world()
    const id = await registered(w)
    w.db.failNext('commitPublish', new Error('connection lost'))
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { bucket: 'public' })
    await rejectsWith(w.service.publish(EDITOR, id), 'internal')
    expect(w.db.tasks).toEqual([expect.objectContaining({ kind: 'delete_public_object', objectKey: `${id}.mp3`, done: false })])
  })

  it('leaves the database alone when the copy to the public bucket fails, and a retry works', async () => {
    const w = world()
    const id = await registered(w)
    w.storage.failNext('copy')
    await rejectsWith(w.service.publish(EDITOR, id), 'storage_unavailable')
    expect(w.db.assets.get(id)?.status).toBe('draft')
    await expect(w.service.publish(EDITOR, id)).resolves.toMatchObject({ id })
  })

  it('is idempotent, repairs a public copy that went missing, and never removes a live file when a repeat fails', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await expect(w.service.publish(EDITOR, id)).resolves.toMatchObject({ id })
    w.storage.blobs.delete(`public/${id}.mp3`)
    await w.service.publish(EDITOR, id)
    expect(w.storage.has('public', `${id}.mp3`)).toBe(true)
    w.db.failNext('commitPublish', new Error('connection lost'))
    await rejectsWith(w.service.publish(EDITOR, id), 'internal')
    expect(w.storage.has('public', `${id}.mp3`)).toBe(true) // still published, so still served
  })

  it('publishBatch reports per-item outcomes on mid-batch failure and supports safe rollback of newly published items only', async () => {
    const w = world()
    const prePublished = await registered(w)
    await w.service.publish(EDITOR, prePublished)
    const draftOk = await registered(w)
    const draftMissing = await registered(w)
    w.storage.blobs.delete(`draft/${draftMissing}.mp3`)

    // Default: keeps succeeded items and reports per-item failure for resume.
    const partial = await w.service.publishBatch(EDITOR, [prePublished, draftOk, draftMissing])
    expect(partial.summary).toEqual({ total: 3, published: 1, alreadyPublished: 1, failed: 1, rolledBack: 0 })
    expect(partial.results.map((r) => [r.id, r.status])).toEqual([
      [prePublished, 'already_published'],
      [draftOk, 'published'],
      [draftMissing, 'failed'],
    ])
    expect(w.db.assets.get(draftOk)?.status).toBe('published')

    // With rollbackNewOnFailure: rolls back ONLY newly published items via DB unpublish first, never touching already_published items.
    const draftOk2 = await registered(w)
    const rolled = await w.service.publishBatch(EDITOR, [prePublished, draftOk2, draftMissing], { rollbackNewOnFailure: true })
    expect(rolled.summary).toEqual({ total: 3, published: 1, alreadyPublished: 1, failed: 1, rolledBack: 1 })
    expect(w.db.assets.get(prePublished)?.status).toBe('published')
    expect(w.storage.has('public', `${prePublished}.mp3`)).toBe(true)
    expect(w.db.assets.get(draftOk2)?.status).toBe('draft')
    expect(w.storage.has('public', `${draftOk2}.mp3`)).toBe(false)
  })
})

describe('unpublish and delete', () => {
  it('takes a public file down in the database first, then removes the object and purges the CDN', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    expect(w.db.assets.get(id)).toMatchObject({ status: 'draft' })
    expect(w.storage.has('public', `${id}.mp3`)).toBe(false)
    expect(w.storage.has('draft', `${id}.mp3`)).toBe(true) // the draft stays
    expect(w.purge).toHaveBeenCalledWith([`https://media.test/${id}.mp3`])
    expect(w.db.tasks.every((task) => task.done)).toBe(true)
  })

  it('reports pending cleanup when R2 fails, with the file already unpublished, and the sweeper finishes the job', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { bucket: 'public' })
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: true })
    expect(w.db.assets.get(id)?.status).toBe('draft') // no longer served by the application
    expect(w.db.tasks.find((task) => task.kind === 'delete_public_object')).toMatchObject({ done: false, attempts: 1, lastError: 'R2 is down' })
    const report = await w.service.sweep(null)
    expect(report.tasksFailed).toBe(0)
    expect(w.storage.has('public', `${id}.mp3`)).toBe(false)
    expect(w.db.tasks.every((task) => task.done)).toBe(true)
  })

  it('never deletes a file that was published again while its old removal was still queued', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { bucket: 'public' })
    await w.service.unpublish(EDITOR, id)
    await w.service.publish(EDITOR, id)
    await w.service.sweep(null)
    expect(w.storage.has('public', `${id}.mp3`)).toBe(true)
    expect(w.db.assets.get(id)).toMatchObject({ status: 'published' })
  })

  it('skips a removal task for a key that is published when the task runs, even if the database still lists it', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await w.db.enqueueTask('delete_public_object', `${id}.mp3`) // a stale task the database did not cancel
    const report = await w.service.sweep(null)
    expect(report.tasksFailed).toBe(0)
    expect(w.storage.has('public', `${id}.mp3`)).toBe(true)
    expect(w.logs.some((entry) => entry.event === 'media.task_skipped')).toBe(true)
  })

  it('keeps retrying a CDN purge that fails until it works', async () => {
    const w = world({ purge: 'fails' })
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: true })
    expect(w.db.tasks.find((task) => task.kind === 'purge_cdn')).toMatchObject({ done: false, attempts: 1 })
    expect((await w.service.sweep(null)).tasksFailed).toBe(1)
  })

  it('treats a missing purge credential as done but says so in the log', async () => {
    const w = world({ purge: 'none' })
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    expect(w.logs.some((entry) => entry.event === 'media.cdn_purge_skipped')).toBe(true)
  })

  it('has nothing to remove for a draft, and a repeat of an unpublish is harmless', async () => {
    const w = world()
    const id = await registered(w)
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    expect(w.db.tasks).toHaveLength(0)
    await w.service.publish(EDITOR, id)
    await w.service.unpublish(EDITOR, id)
    await expect(w.service.unpublish(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    expect(w.db.tasks).toHaveLength(2) // one removal and one purge, not doubled by the repeat
  })

  it('refuses a learner', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await rejectsWith(w.service.unpublish(LEARNER, id), 'forbidden')
    expect(w.db.assets.get(id)?.status).toBe('published')
  })

  it('deletes a draft: the row first, then both objects', async () => {
    const w = world()
    const id = await registered(w)
    await expect(w.service.remove(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    expect(w.db.assets.size).toBe(0)
    expect(w.storage.keys('draft')).toEqual([])
  })

  it('refuses to delete a published file, and a file a question still uses, touching nothing in R2', async () => {
    const w = world()
    const published = await registered(w)
    await w.service.publish(EDITOR, published)
    await rejectsWith(w.service.remove(EDITOR, published), 'rule_violation')
    const used = await registered(w)
    w.db.referenced.add(used)
    await rejectsWith(w.service.remove(EDITOR, used), 'conflict')
    expect(w.storage.has('draft', `${used}.mp3`)).toBe(true)
    expect(w.storage.has('public', `${published}.mp3`)).toBe(true)
  })

  it('finishes a delete later when R2 was unavailable, and a repeat of the delete is a no-op', async () => {
    const w = world()
    const id = await registered(w)
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { bucket: 'draft' })
    await expect(w.service.remove(EDITOR, id)).resolves.toEqual({ id, cleanupPending: true })
    expect(w.db.assets.size).toBe(0)
    await expect(w.service.remove(EDITOR, id)).resolves.toEqual({ id, cleanupPending: false })
    await w.service.sweep(null)
    expect(w.storage.keys('draft')).toEqual([])
    expect(w.db.tasks.every((task) => task.done)).toBe(true)
  })
})

describe('readUrl', () => {
  it('gives everyone the CDN URL of a published file, with no signing and no expiry', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    await expect(w.service.readUrl(LEARNER, id)).resolves.toEqual({ url: `https://media.test/${id}.mp3`, expiresAt: null })
    await expect(w.service.readUrl(EDITOR, id)).resolves.toEqual({ url: `https://media.test/${id}.mp3`, expiresAt: null })
    expect(w.storage.presigned.filter((request) => request.operation === 'download')).toEqual([])
  })

  it('shows a draft to editors only, as if it did not exist for everyone else', async () => {
    const w = world()
    const id = await registered(w)
    await rejectsWith(w.service.readUrl(LEARNER, id), 'not_found')
    const signed = await w.service.readUrl(EDITOR, id)
    expect(signed).toMatchObject({ expiresAt: '2026-11-11T00:05:00.000Z' })
    expect(signed.url).toContain('https://r2.test/draft/')
  })

  it('stops serving a file the moment it is unpublished, even before R2 cleanup', async () => {
    const w = world()
    const id = await registered(w)
    await w.service.publish(EDITOR, id)
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { bucket: 'public' })
    await w.service.unpublish(EDITOR, id)
    await rejectsWith(w.service.readUrl(LEARNER, id), 'not_found')
  })
})

describe('sweep', () => {
  it('is for editors and the scheduler: a learner cannot run it, and nothing is listed for them', async () => {
    const w = world()
    const list = vi.spyOn(w.storage, 'list')
    await rejectsWith(w.service.sweep(LEARNER), 'forbidden')
    expect(list).not.toHaveBeenCalled()
    await expect(w.service.sweep(EDITOR)).resolves.toBeDefined()
  })

  it('fails abandoned uploads and removes their objects', async () => {
    const w = world()
    const id = await upload(w)
    w.db.abandon(id)
    const report = await w.service.sweep(null)
    expect(report.expiredUploads).toBe(1)
    expect(w.storage.has('draft', `uploads/${id}`)).toBe(false)
  })

  it('removes orphan objects but keeps live ones, recent ones and files of uploads in progress', async () => {
    const w = world()
    const live = await registered(w)
    await w.service.publish(EDITOR, live)
    const inProgress = await w.service.requestUpload(EDITOR, { mimeType: 'audio/mpeg', size: 10, name: 'a' })
    w.storage.put('draft', `uploads/${inProgress.uploadId}`, mp3(10), { contentType: 'audio/mpeg', lastModified: new Date(w.clock.now.getTime() - 3 * 60 * MINUTE) })
    const old = new Date(w.clock.now.getTime() - 3 * 60 * MINUTE)
    const young = new Date(w.clock.now.getTime() - 2 * MINUTE)
    w.storage.put('public', 'old-orphan.mp3', 'x', { contentType: 'audio/mpeg', lastModified: old })
    w.storage.put('public', 'young-orphan.mp3', 'x', { contentType: 'audio/mpeg', lastModified: young })
    w.storage.put('draft', 'uploads/old-abandoned', 'x', { contentType: 'audio/mpeg', lastModified: old })
    w.storage.put('draft', 'old-final-orphan.mp3', 'x', { contentType: 'audio/mpeg', lastModified: old })
    w.storage.put('draft', 'young-final.mp3', 'x', { contentType: 'audio/mpeg', lastModified: young })
    const report = await w.service.sweep(null)
    expect(report.orphansDeleted).toEqual({ public: 1, uploads: 1, private: 1 })
    expect(report.quotaFixed).toBe(0)
    expect(w.storage.has('public', `${live}.mp3`)).toBe(true)
    expect(w.storage.has('draft', `${live}.mp3`)).toBe(true)
    expect(w.storage.has('draft', `uploads/${inProgress.uploadId}`)).toBe(true)
    expect(w.storage.has('public', 'young-orphan.mp3')).toBe(true)
    expect(w.storage.has('draft', 'young-final.mp3')).toBe(true)
    expect(w.storage.has('public', 'old-orphan.mp3')).toBe(false)
  })

  it('removes a public copy that no publication backs (a half-finished publish) and nothing else', async () => {
    const w = world()
    const id = await registered(w)
    w.storage.put('public', `${id}.mp3`, 'x', { contentType: 'audio/mpeg', lastModified: new Date(w.clock.now.getTime() - 30 * MINUTE) })
    await w.service.sweep(null)
    expect(w.storage.has('public', `${id}.mp3`)).toBe(false)
    expect(w.storage.has('draft', `${id}.mp3`)).toBe(true)
  })

  it('carries on when one deletion fails, and reports it in the log', async () => {
    const w = world()
    const old = new Date(w.clock.now.getTime() - 3 * 60 * MINUTE)
    w.storage.put('public', 'a.mp3', 'x', { contentType: 'audio/mpeg', lastModified: old })
    w.storage.put('public', 'b.mp3', 'x', { contentType: 'audio/mpeg', lastModified: old })
    w.storage.failNext('delete', new StorageError('R2 is down', 503, true), { key: 'a.mp3' })
    const report = await w.service.sweep(null)
    expect(report.orphansDeleted.public).toBe(1)
    expect(w.logs.some((entry) => entry.event === 'media.orphan_delete_failed')).toBe(true)
  })

  it('reconciles the media quota and reports how many owners were corrected', async () => {
    const w = world()
    w.db.quotaDrift = 2
    expect((await w.service.sweep(null)).quotaFixed).toBe(2)
    expect(w.db.calls.at(-1)).toBe('reconcileQuota')
  })

  it('tells whether the CDN can be purged', async () => {
    expect((await world().service.sweep(null)).cdnPurgeConfigured).toBe(true)
    expect((await world({ purge: 'none' }).service.sweep(null)).cdnPurgeConfigured).toBe(false)
  })
})

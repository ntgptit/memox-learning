import { gunzipSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { MediaError } from './errors.ts'
import type { Logger } from './service.ts'
import { sha256Hex } from './sigv4.ts'
import { StorageError } from './storage.ts'
import { createStoryEditionService, editionKey, EDITION_PUBLISH_BATCH_SIZE, EDITION_PUBLISH_BYTE_BUDGET, EDITION_PUBLISH_WALL_BUDGET_MS } from './story-editions.ts'
import { EDITOR, LEARNER } from './testing/fake-database.ts'
import { FakeStoryEditionDatabase, READER_TOKEN } from './testing/fake-story-edition-database.ts'
import { MemoryStorage } from './testing/memory-storage.ts'

const DAY = 24 * 60 * 60 * 1000
const KOREAN = 3

function world() {
  const clock = { now: new Date('2026-12-26T00:00:00Z') }
  const storage = new MemoryStorage(() => clock.now)
  const db = new FakeStoryEditionDatabase()
  const logs: { level: string; event: string; fields?: Record<string, unknown> }[] = []
  const logger: Logger = {
    info: (event, fields) => logs.push({ level: 'info', event, fields }),
    warn: (event, fields) => logs.push({ level: 'warn', event, fields }),
    error: (event, fields) => logs.push({ level: 'error', event, fields }),
  }
  const service = createStoryEditionService({
    db,
    storage,
    isEditor: (actor) => Promise.resolve(actor === EDITOR),
    config: { readTtlSeconds: 300 },
    logger,
    now: () => clock.now,
  })
  let counter = 0
  const add = async (body: string, options: { published?: boolean; byteSize?: number; languageId?: number } = {}) => {
    const contentHash = await sha256Hex(body)
    const row = {
      chapterId: `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
      languageId: options.languageId ?? KOREAN,
      body,
      contentHash,
      byteSize: options.byteSize ?? new TextEncoder().encode(body).length,
      publishedHash: options.published === true ? contentHash : null,
    }
    db.rows.push(row)
    return row
  }
  return { service, storage, db, logs, clock, add }
}

const text = (bytes: Uint8Array): string => new TextDecoder().decode(gunzipSync(bytes))

describe('publishing story editions', () => {
  it('uploads every waiting document, records it and reports the queue as drained', async () => {
    const w = world()
    const first = await w.add('{"title": "one"}')
    const second = await w.add('{"title": "two"}')
    expect(await w.service.publish(null)).toEqual({ published: 2, superseded: 0, failed: 0, drained: true })
    expect(w.storage.keys('editions').sort()).toEqual([editionKey(first.contentHash), editionKey(second.contentHash)].sort())
    expect(w.db.rows.every((row) => row.publishedHash === row.contentHash)).toBe(true)
  })

  it('stores the exact text, gzipped, under its hash with the headers a browser needs', async () => {
    const w = world()
    const body = '{"title": "신조협려", "lines": ["Dương Quá gặp Tiểu Long Nữ", "양과 — 小龍女"]}'
    const row = await w.add(body)
    await w.service.publish(null)
    const stored = w.storage.get('editions', `v1/${row.contentHash}.json`)
    expect(stored).toMatchObject({ contentType: 'application/json; charset=utf-8', contentEncoding: 'gzip', cacheControl: 'private, max-age=31536000, immutable' })
    expect(text(stored?.bytes ?? new Uint8Array())).toBe(body)
    expect(await sha256Hex(text(stored?.bytes ?? new Uint8Array()))).toBe(row.contentHash)
  })

  it('lets an editor run it and refuses a learner before touching the queue', async () => {
    const w = world()
    await w.add('{"a": 1}')
    const refusal = await w.service.publish(LEARNER).catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(MediaError)
    expect(refusal).toMatchObject({ code: 'forbidden' })
    expect(w.db.calls).toEqual([])
    expect(await w.service.publish(EDITOR)).toMatchObject({ published: 1, drained: true })
  })

  it('records nothing when the bucket refuses every upload, and stops instead of trying the same rows again', async () => {
    const w = world()
    await w.add('{"a": 1}')
    await w.add('{"a": 2}')
    w.storage.failNext('putObject', new StorageError('NoSuchBucket', 404, false), { bucket: 'editions' }, 100)
    expect(await w.service.publish(null)).toEqual({ published: 0, superseded: 0, failed: 2, drained: false })
    expect(w.db.rows.every((row) => row.publishedHash === null)).toBe(true)
    expect(w.db.calls.filter((call) => call === 'unpublished')).toHaveLength(2)
    expect(w.db.calls).not.toContain('markPublished')
  })

  it('leaves a chapter saved after the batch was read in the queue, and publishes its new text in the same run', async () => {
    const w = world()
    const row = await w.add('{"text": "old"}')
    const oldHash = row.contentHash
    const newBody = '{"text": "new"}'
    const newHash = await sha256Hex(newBody)
    w.db.afterUnpublished = () => {
      w.db.afterUnpublished = null
      row.body = newBody
      row.contentHash = newHash
    }
    expect(await w.service.publish(null)).toEqual({ published: 1, superseded: 1, failed: 0, drained: true })
    expect(w.storage.has('editions', editionKey(oldHash))).toBe(true)
    expect(row.publishedHash).toBe(newHash)
    expect(text(w.storage.get('editions', editionKey(newHash))?.bytes ?? new Uint8Array())).toBe(newBody)
  })

  it('publishes the rows behind one that keeps failing, logs the failure without the text and ends', async () => {
    const w = world()
    const broken = await w.add('{"secret": "chapter text"}')
    broken.contentHash = 'f'.repeat(64)
    const fine = await w.add('{"a": 2}')
    expect(await w.service.publish(null)).toEqual({ published: 1, superseded: 0, failed: 1, drained: false })
    expect(fine.publishedHash).toBe(fine.contentHash)
    expect(broken.publishedHash).toBeNull()
    expect(w.storage.keys('editions')).toEqual([editionKey(fine.contentHash)])
    const failure = w.logs.find((entry) => entry.event === 'story_editions.publish_failed')
    expect(failure?.fields).toMatchObject({ chapterId: broken.chapterId, languageId: KOREAN, contentHash: 'f'.repeat(64) })
    expect(JSON.stringify(w.logs)).not.toContain('chapter text')
  })

  it('does not record a document whose record call fails, and counts it as failed', async () => {
    const w = world()
    const row = await w.add('{"a": 1}')
    w.db.failNext('markPublished')
    expect(await w.service.publish(null)).toEqual({ published: 0, superseded: 0, failed: 1, drained: false })
    expect(row.publishedHash).toBeNull()
  })

  it('stops at the byte budget with the queue not drained', async () => {
    const w = world()
    const half = EDITION_PUBLISH_BYTE_BUDGET / 2
    for (let index = 0; index < 5; index++) await w.add(`{"n": ${index}}`, { byteSize: half })
    expect(await w.service.publish(null)).toEqual({ published: 2, superseded: 0, failed: 0, drained: false })
    expect(w.db.rows.filter((row) => row.publishedHash !== null)).toHaveLength(2)
  })

  it('stops at the time budget with the queue not drained', async () => {
    const w = world()
    for (let index = 0; index < 3; index++) await w.add(`{"n": ${index}}`)
    const put = w.storage.putObject.bind(w.storage)
    w.storage.putObject = (...args) => {
      w.clock.now = new Date(w.clock.now.getTime() + EDITION_PUBLISH_WALL_BUDGET_MS)
      return put(...args)
    }
    expect(await w.service.publish(null)).toEqual({ published: 1, superseded: 0, failed: 0, drained: false })
  })

  it('reads the queue again after a full batch', async () => {
    const w = world()
    for (let index = 0; index < EDITION_PUBLISH_BATCH_SIZE + 2; index++) await w.add(`{"n": ${index}}`)
    expect(await w.service.publish(null)).toEqual({ published: EDITION_PUBLISH_BATCH_SIZE + 2, superseded: 0, failed: 0, drained: true })
  })

  it('fails as a whole when the queue cannot be read', async () => {
    const w = world()
    w.db.failNext('unpublished')
    await expect(w.service.publish(null)).rejects.toBeInstanceOf(MediaError)
  })
})

describe('signed URLs of story editions', () => {
  it('signs a short-lived download of the editions bucket for each key the database returns', async () => {
    const w = world()
    const published = await w.add('{"a": 1}', { published: true })
    const draft = await w.add('{"a": 2}')
    const other = await w.add('{"a": 3}', { published: true, languageId: 1 })
    const { editions } = await w.service.urls(READER_TOKEN, [published.chapterId, draft.chapterId, other.chapterId], KOREAN)
    expect(editions).toEqual([
      {
        chapterId: published.chapterId,
        languageId: KOREAN,
        hash: published.contentHash,
        byteSize: published.byteSize,
        url: `https://r2.test/editions/v1/${published.contentHash}.json?download`,
        expiresAt: '2026-12-26T00:05:00.000Z',
      },
    ])
    expect(w.storage.presigned).toEqual([{ operation: 'download', bucket: 'editions', key: `v1/${published.contentHash}.json`, expiresSeconds: 300 }])
  })

  it('signs nothing for a caller the database refuses', async () => {
    const w = world()
    const published = await w.add('{"a": 1}', { published: true })
    await expect(w.service.urls('stranger', [published.chapterId], KOREAN)).rejects.toMatchObject({ code: 'forbidden' })
    expect(w.storage.presigned).toEqual([])
  })
})

describe('deleting editions nobody uses', () => {
  const OLD = new Date('2026-12-20T00:00:00Z')

  it('deletes an old object no edition points at and keeps the ones in use', async () => {
    const w = world()
    const published = await w.add('{"a": 1}', { published: true })
    const waiting = await w.add('{"a": 2}')
    const previous = 'b'.repeat(64)
    waiting.publishedHash = previous
    const orphan = 'c'.repeat(64)
    for (const hash of [published.contentHash, waiting.contentHash, previous, orphan]) w.storage.put('editions', editionKey(hash), 'x', { contentType: 'application/json', lastModified: OLD })
    expect(await w.service.deleteOrphans()).toBe(1)
    expect(w.storage.keys('editions').sort()).toEqual([editionKey(published.contentHash), editionKey(waiting.contentHash), editionKey(previous)].sort())
  })

  it('keeps an orphan younger than a day and anything that is not an edition key', async () => {
    const w = world()
    w.storage.put('editions', editionKey('c'.repeat(64)), 'x', { contentType: 'application/json', lastModified: new Date(w.clock.now.getTime() - DAY + 1000) })
    w.storage.put('editions', 'v1/notes.txt', 'x', { contentType: 'text/plain', lastModified: OLD })
    w.storage.put('editions', `v1/${'C'.repeat(64)}.json`, 'x', { contentType: 'application/json', lastModified: OLD })
    w.storage.put('editions', `v2/${'c'.repeat(64)}.json`, 'x', { contentType: 'application/json', lastModified: OLD })
    expect(await w.service.deleteOrphans()).toBe(0)
    expect(w.storage.keys('editions')).toHaveLength(4)
    expect(w.db.calls).toEqual([])
  })

  it('keeps an object that was uploaded again after the unused hashes were listed', async () => {
    const w = world()
    const hash = 'c'.repeat(64)
    w.storage.put('editions', editionKey(hash), 'x', { contentType: 'application/json', lastModified: OLD })
    w.db.afterUnreferenced = () => w.storage.put('editions', editionKey(hash), 'x', { contentType: 'application/json' })
    expect(await w.service.deleteOrphans()).toBe(0)
    expect(w.storage.has('editions', editionKey(hash))).toBe(true)
  })

  it('reports null and logs, instead of throwing, when the bucket or the database fails', async () => {
    const w = world()
    w.storage.failNext('list', new StorageError('NoSuchBucket', 404, false), { bucket: 'editions' })
    expect(await w.service.deleteOrphans()).toBeNull()
    w.storage.put('editions', editionKey('c'.repeat(64)), 'x', { contentType: 'application/json', lastModified: OLD })
    w.db.failNext('unreferencedHashes')
    expect(await w.service.deleteOrphans()).toBeNull()
    expect(w.storage.keys('editions')).toHaveLength(1)
    expect(w.logs.filter((entry) => entry.event === 'story_editions.sweep_failed')).toHaveLength(2)
  })
})

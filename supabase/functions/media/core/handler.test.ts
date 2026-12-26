import { describe, expect, it, vi } from 'vitest'

import { noCdnPurger } from './cdn.ts'
import { createHandler, type UserVerifier } from './handler.ts'
import { createMediaService, type Logger } from './service.ts'
import { sha256Hex } from './sigv4.ts'
import { StorageError } from './storage.ts'
import { createStoryEditionService, editionKey } from './story-editions.ts'
import { EDITOR, FakeDatabase, LEARNER } from './testing/fake-database.ts'
import { FakeStoryEditionDatabase } from './testing/fake-story-edition-database.ts'
import { MemoryStorage } from './testing/memory-storage.ts'

const ORIGIN = 'https://app.example.com'
const SECRET = 'a-very-long-cleanup-secret-value-0123456789'
const STRANGER = '00000000-0000-4000-8000-0000000000a9'
const TOKENS: Record<string, string> = { 'editor-token': EDITOR, 'learner-token': LEARNER, 'stranger-token': STRANGER }

function setup(options: { cleanupSecret?: string | null; verifier?: UserVerifier } = {}) {
  const storage = new MemoryStorage()
  const db = new FakeDatabase()
  const errors: { event: string; fields?: Record<string, unknown> }[] = []
  const logger: Logger = { info: () => undefined, warn: () => undefined, error: (event, fields) => errors.push({ event, fields }) }
  let counter = 0
  const service = createMediaService({
    db,
    storage,
    cdn: noCdnPurger,
    config: { uploadTtlSeconds: 300, readTtlSeconds: 300 },
    logger,
    now: () => new Date(),
    newId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
  })
  const verifier: UserVerifier = options.verifier ?? { verify: (token) => Promise.resolve(TOKENS[token] === undefined ? null : { id: TOKENS[token] }) }
  const editionsDb = new FakeStoryEditionDatabase()
  editionsDb.readers.clear()
  editionsDb.readers.add('learner-token').add('editor-token')
  const editions = createStoryEditionService({ db: editionsDb, storage, isEditor: (actor) => db.isEditor(actor), config: { readTtlSeconds: 300 }, logger, now: () => new Date() })
  const handle = createHandler({ config: { allowedOrigins: [ORIGIN], cleanupSecret: options.cleanupSecret === undefined ? SECRET : options.cleanupSecret }, verifier, service, editions, logger })
  const call = (body: unknown, headers: Record<string, string> = {}, method = 'POST') =>
    handle(new Request('https://project.supabase.co/functions/v1/media', { method, headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }))
  const asEditor = (body: unknown) => call(body, { authorization: 'Bearer editor-token' })
  const asLearner = (body: unknown) => call(body, { authorization: 'Bearer learner-token' })
  let chapters = 0
  const addEdition = async (body: string, published = false) => {
    const contentHash = await sha256Hex(body)
    const row = { chapterId: `00000000-0000-4000-8000-${String(++chapters).padStart(12, 'c')}`, languageId: 3, body, contentHash, byteSize: body.length, publishedHash: published ? contentHash : null }
    editionsDb.rows.push(row)
    return row
  }
  return { call, asEditor, asLearner, storage, db, errors, editionsDb, addEdition }
}

const uploadBody = { action: 'upload-url', mimeType: 'audio/mpeg', size: 1000, name: 'a.mp3' }
const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string; message: string; sqlstate?: string } }).error

describe('authentication', () => {
  it('refuses a request with no token, a malformed header and an invalid token', async () => {
    const w = setup()
    expect((await w.call(uploadBody)).status).toBe(401)
    expect((await w.call(uploadBody, { authorization: 'Basic abc' })).status).toBe(401)
    const invalid = await w.call(uploadBody, { authorization: 'Bearer nope' })
    expect(invalid.status).toBe(401)
    expect((await errorOf(invalid)).code).toBe('unauthenticated')
    expect(w.storage.presigned).toHaveLength(0)
  })

  it('takes the person from the verified token only; a role or user id in the body changes nothing', async () => {
    const w = setup()
    const response = await w.asLearner({ ...uploadBody, role: 'admin', actor: EDITOR, userId: EDITOR, is_editor: true })
    expect(response.status).toBe(403)
    expect(w.db.tickets.size).toBe(0)
    expect(w.db.calls).toEqual(['beginUpload'])
  })

  it('asks the database, not the client, for the role: the same body succeeds for an editor', async () => {
    const response = await setup().asEditor(uploadBody)
    expect(response.status).toBe(200)
  })

  it('answers 500 without detail when the auth server cannot be reached', async () => {
    const w = setup({ verifier: { verify: () => Promise.reject(new Error('auth.internal:5432 refused')) } })
    const response = await w.asEditor(uploadBody)
    expect(response.status).toBe(500)
    expect(JSON.stringify(await response.json())).not.toContain('5432')
    expect(w.errors).toHaveLength(1)
  })
})

describe('requests', () => {
  it('passes the personal space to the database, leaves the system one out, and refuses any other value', async () => {
    const w = setup()
    const begin = vi.spyOn(w.db, 'beginUpload')
    expect((await w.asEditor({ ...uploadBody, space: 'personal' })).status).toBe(200)
    expect(begin.mock.calls[0]?.[1]).toMatchObject({ space: 'personal' })
    expect((await w.asEditor({ ...uploadBody, space: 'system' })).status).toBe(200)
    expect(begin.mock.calls[1]?.[1]).not.toHaveProperty('space')
    const refused = await w.asEditor({ ...uploadBody, space: 'org' })
    expect(refused.status).toBe(400)
    expect((await errorOf(refused)).code).toBe('invalid_request')
    expect(begin).toHaveBeenCalledTimes(2)
  })

  it('passes the avatar space (a profile picture) to the database', async () => {
    const w = setup()
    const begin = vi.spyOn(w.db, 'beginUpload')
    expect((await w.asEditor({ ...uploadBody, mimeType: 'image/png', name: 'me.png', space: 'avatar' })).status).toBe(200)
    expect(begin.mock.calls[0]?.[1]).toMatchObject({ space: 'avatar' })
  })

  it('returns a grant with no-store caching and the CORS headers of an allowed origin', async () => {
    const response = await setup().asEditor(uploadBody)
    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const grant = (await response.json()) as { uploadId: string; upload: { method: string; headers: Record<string, string> } }
    expect(grant.upload.method).toBe('PUT')
    expect(grant.upload.headers['Content-Type']).toBe('audio/mpeg')
  })

  it('answers a preflight for an allowed origin only', async () => {
    const w = setup()
    const allowed = await w.call(null, {}, 'OPTIONS')
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(allowed.headers.get('Access-Control-Allow-Headers')).toContain('authorization')
    const foreign = await w.call(null, { origin: 'https://evil.example' }, 'OPTIONS')
    expect(foreign.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('does not give another origin a way to read the answer', async () => {
    const response = await setup().call(uploadBody, { authorization: 'Bearer editor-token', origin: 'https://evil.example' })
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('accepts POST only', async () => {
    const response = await setup().call(null, { authorization: 'Bearer editor-token' }, 'GET')
    expect(response.status).toBe(405)
  })

  it.each([
    ['text that is not JSON', 'not json', 'invalid_request', 400],
    ['a JSON array', '[1,2]', 'invalid_request', 400],
    ['an unknown action', JSON.stringify({ action: 'drop-database' }), 'invalid_request', 400],
    ['a missing action', JSON.stringify({}), 'invalid_request', 400],
    ['a size that is not an integer', JSON.stringify({ ...uploadBody, size: 1.5 }), 'invalid_request', 400],
    ['a negative size', JSON.stringify({ ...uploadBody, size: -1 }), 'invalid_request', 400],
    ['a size given as text', JSON.stringify({ ...uploadBody, size: '1000' }), 'invalid_request', 400],
    ['a name that is too long', JSON.stringify({ ...uploadBody, name: 'x'.repeat(201) }), 'invalid_request', 400],
    ['a body that is too large', JSON.stringify({ ...uploadBody, name: 'x'.repeat(20000) }), 'payload_too_large', 413],
  ])('refuses %s before any work is done', async (_label, body, code, status) => {
    const w = setup()
    const response = await w.asEditor(body)
    expect(response.status).toBe(status)
    expect((await errorOf(response)).code).toBe(code)
    expect(w.db.calls).toEqual([])
    expect(w.storage.presigned).toHaveLength(0)
  })

  it('validates the ids of the other actions', async () => {
    const w = setup()
    expect((await w.asEditor({ action: 'publish', id: 'nope' })).status).toBe(400)
    expect((await w.asEditor({ action: 'complete-upload' })).status).toBe(400)
    expect((await w.asEditor({ action: 'read-url', id: 'x' })).status).toBe(400)
    expect((await w.asEditor({ action: 'read-urls', ids: [] })).status).toBe(400)
    expect((await w.asEditor({ action: 'read-urls', ids: ['x'] })).status).toBe(400)
    expect((await w.asEditor({ action: 'read-urls', ids: 'x' })).status).toBe(400)
    expect((await w.asEditor({ action: 'read-urls', ids: new Array(201).fill('00000000-0000-4000-8000-000000000001') })).status).toBe(400)
    expect(w.db.calls).toEqual([])
  })

  it('reports a rule refusal with its SQLSTATE so the admin screen can say why', async () => {
    const response = await setup().asEditor({ ...uploadBody, mimeType: 'text/html' })
    expect(response.status).toBe(422)
    expect(await errorOf(response)).toMatchObject({ code: 'rule_violation', sqlstate: '23514' })
  })

  it('does not leak the cause of an internal failure', async () => {
    const w = setup()
    w.db.failNext('beginUpload', new Error('password authentication failed for user "postgres"'))
    const response = await w.asEditor(uploadBody)
    expect(response.status).toBe(500)
    expect(JSON.stringify(await response.json())).not.toContain('password')
    expect(w.errors[0]?.fields?.reason).toContain('password') // it is logged for operators, not returned
  })

  it('runs the whole flow from the first request to a public file', async () => {
    const w = setup()
    const grant = (await (await w.asEditor(uploadBody)).json()) as { uploadId: string }
    w.storage.put('draft', `uploads/${grant.uploadId}`, new Uint8Array([0x49, 0x44, 0x33, 4, 0, ...new Array(995).fill(0)]), { contentType: 'audio/mpeg' })
    expect(await (await w.asEditor({ action: 'complete-upload', uploadId: grant.uploadId })).json()).toEqual({ assetId: grant.uploadId })
    expect(await (await w.asEditor({ action: 'publish', id: grant.uploadId })).json()).toEqual({ id: grant.uploadId, url: `https://media.test/${grant.uploadId}.mp3` })
    expect(await (await w.asLearner({ action: 'read-url', id: grant.uploadId })).json()).toEqual({ url: `https://media.test/${grant.uploadId}.mp3`, expiresAt: null })
    // Several at once: a published file gets its public URL; an unknown one is left out without an error.
    expect(await (await w.asLearner({ action: 'read-urls', ids: [grant.uploadId, '00000000-0000-4000-8000-00000000dead', grant.uploadId.toUpperCase()] })).json()).toEqual({ urls: { [grant.uploadId]: `https://media.test/${grant.uploadId}.mp3` } })
    expect(await (await w.asEditor({ action: 'unpublish', id: grant.uploadId })).json()).toEqual({ id: grant.uploadId, cleanupPending: false })
    expect(await (await w.asLearner({ action: 'read-urls', ids: [grant.uploadId] })).json()).toEqual({ urls: {} })
    expect((await w.asLearner({ action: 'read-url', id: grant.uploadId })).status).toBe(404)
    expect(await (await w.asEditor({ action: 'delete', id: grant.uploadId })).json()).toEqual({ id: grant.uploadId, cleanupPending: false })
    expect(w.storage.keys('draft')).toEqual([])
    expect(w.storage.keys('public')).toEqual([])
  })

  it('validates module context on upload-url and rejects personal/avatar context or mismatched entityType', async () => {
    const w = setup()
    const entityId = '10000000-0000-4000-8000-000000000001'
    expect((await w.asEditor({ ...uploadBody, space: 'personal', module: 'stories' })).status).toBe(400)
    expect((await w.asEditor({ ...uploadBody, space: 'avatar', module: 'shared' })).status).toBe(400)
    expect((await w.asEditor({ ...uploadBody, module: 'stories', entityType: 'exam', entityId })).status).toBe(400)
    expect((await w.asEditor({ ...uploadBody, module: 'stories', entityType: 'story' })).status).toBe(400)
    const ok = await w.asEditor({ ...uploadBody, module: 'stories', entityType: 'story', entityId })
    expect(ok.status).toBe(200)
    const { uploadId } = (await ok.json()) as { uploadId: string }
    expect(w.db.tickets.get(uploadId)).toMatchObject({ module: 'stories', entityType: 'story', entityId })
  })

  it('handles publish-batch via HTTP and rejects learners or empty lists', async () => {
    const w = setup()
    const g1 = (await (await w.asEditor(uploadBody)).json()) as { uploadId: string }
    w.storage.put('draft', `uploads/${g1.uploadId}`, new Uint8Array([0x49, 0x44, 0x33, 4, 0, ...new Array(995).fill(0)]), { contentType: 'audio/mpeg' })
    await w.asEditor({ action: 'complete-upload', uploadId: g1.uploadId })
    expect((await w.asEditor({ action: 'publish-batch', ids: [] })).status).toBe(400)
    expect((await w.asLearner({ action: 'publish-batch', ids: [g1.uploadId] })).status).toBe(403)
    const res = await w.asEditor({ action: 'publish-batch', ids: [g1.uploadId, g1.uploadId] })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      results: [{ id: g1.uploadId, status: 'published', url: `https://media.test/${g1.uploadId}.mp3` }],
      summary: { total: 1, published: 1, alreadyPublished: 0, failed: 0, rolledBack: 0 },
    })
  })
})

describe('import-provider-avatar', () => {
  it('needs a signed-in person and answers with the import status', async () => {
    const w = setup()
    expect((await w.call({ action: 'import-provider-avatar' })).status).toBe(401)
    const response = await w.asLearner({ action: 'import-provider-avatar' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'none' })
    expect(w.db.calls).toEqual(['providerAvatarUrl'])
  })
})

describe('cleanup', () => {
  it('runs for a scheduler holding the shared secret, with no user', async () => {
    const w = setup()
    const response = await w.call({ action: 'cleanup' }, { 'x-cleanup-secret': SECRET })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ expiredUploads: 0 })
  })

  it('refuses a wrong secret and a disabled secret path', async () => {
    expect((await setup().call({ action: 'cleanup' }, { 'x-cleanup-secret': 'wrong' })).status).toBe(401)
    expect((await setup({ cleanupSecret: null }).call({ action: 'cleanup' }, { 'x-cleanup-secret': SECRET })).status).toBe(401)
  })

  it('also runs for a signed-in editor, and refuses a learner by running nothing for them', async () => {
    const w = setup()
    expect((await w.asEditor({ action: 'cleanup' })).status).toBe(200)
    const sweep = vi.spyOn(w.storage, 'list')
    sweep.mockClear()
    // A learner is authenticated but the sweep is not theirs: it is allowed only for editors.
    expect((await w.asLearner({ action: 'cleanup' })).status).toBe(403)
    expect(sweep).not.toHaveBeenCalled()
  })
})

describe('story editions', () => {
  const LONG_AGO = new Date('2026-01-01T00:00:00Z')

  it('publishes for a scheduler holding the shared secret, with no user', async () => {
    const w = setup()
    const row = await w.addEdition('{"a": 1}')
    const response = await w.call({ action: 'publish-story-editions' }, { 'x-cleanup-secret': SECRET })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ published: 1, superseded: 0, failed: 0, drained: true })
    expect(w.storage.has('editions', editionKey(row.contentHash))).toBe(true)
  })

  it('falls back to the signed-in person when the secret is wrong or the secret path is off', async () => {
    const w = setup()
    await w.addEdition('{"a": 1}')
    expect((await w.call({ action: 'publish-story-editions' }, { 'x-cleanup-secret': 'wrong' })).status).toBe(401)
    expect((await setup({ cleanupSecret: null }).call({ action: 'publish-story-editions' }, { 'x-cleanup-secret': SECRET })).status).toBe(401)
    expect((await w.call({ action: 'publish-story-editions' }, { 'x-cleanup-secret': 'wrong', authorization: 'Bearer learner-token' })).status).toBe(403)
    expect(w.storage.keys('editions')).toEqual([])
    expect((await w.asEditor({ action: 'publish-story-editions' })).status).toBe(200)
    expect(w.storage.keys('editions')).toHaveLength(1)
  })

  it('does not let the shared secret reach any other action', async () => {
    const w = setup()
    expect((await w.call({ action: 'story-edition-urls', chapterIds: ['00000000-0000-4000-8000-00000000000c'], languageId: 3 }, { 'x-cleanup-secret': SECRET })).status).toBe(401)
    expect((await w.call(uploadBody, { 'x-cleanup-secret': SECRET })).status).toBe(401)
  })

  it('signs the editions a reader may read, asking the database with the reader\'s own token', async () => {
    const w = setup()
    const published = await w.addEdition('{"a": 1}', true)
    const draft = await w.addEdition('{"a": 2}')
    const response = await w.asLearner({ action: 'story-edition-urls', chapterIds: [published.chapterId.toUpperCase(), draft.chapterId], languageId: 3 })
    expect(response.status).toBe(200)
    const { editions } = (await response.json()) as { editions: Record<string, unknown>[] }
    expect(editions).toHaveLength(1)
    expect(editions[0]).toMatchObject({ chapterId: published.chapterId, languageId: 3, hash: published.contentHash, byteSize: 8, url: `https://r2.test/editions/v1/${published.contentHash}.json?download` })
    expect(typeof editions[0]?.expiresAt).toBe('string')
    // A person the auth server knows but the database refuses gets nothing: the token decides, not this function.
    const refused = await w.call({ action: 'story-edition-urls', chapterIds: [published.chapterId], languageId: 3 }, { authorization: 'Bearer stranger-token' })
    expect(refused.status).toBe(403)
  })

  it('asks nothing of the database without a valid token', async () => {
    const w = setup()
    const body = { action: 'story-edition-urls', chapterIds: ['00000000-0000-4000-8000-00000000000c'], languageId: 3 }
    expect((await w.call(body)).status).toBe(401)
    expect((await w.call(body, { authorization: 'Bearer nope' })).status).toBe(401)
    expect(w.editionsDb.calls).toEqual([])
  })

  it('refuses a malformed request before asking the database', async () => {
    const w = setup()
    const id = '00000000-0000-4000-8000-00000000000c'
    const bad: Record<string, unknown>[] = [
      { languageId: 3 },
      { chapterIds: [], languageId: 3 },
      { chapterIds: Array.from({ length: 201 }, () => id), languageId: 3 },
      { chapterIds: ['not-a-uuid'], languageId: 3 },
      { chapterIds: id, languageId: 3 },
      { chapterIds: [id] },
      { chapterIds: [id], languageId: 0 },
      { chapterIds: [id], languageId: -1 },
      { chapterIds: [id], languageId: 1.5 },
      { chapterIds: [id], languageId: '3' },
      { chapterIds: [id], languageId: 32768 },
    ]
    for (const body of bad) {
      const response = await w.asLearner({ action: 'story-edition-urls', ...body })
      expect([JSON.stringify(body).slice(0, 60), response.status]).toEqual([JSON.stringify(body).slice(0, 60), 400])
    }
    expect(w.editionsDb.calls).toEqual([])
    expect((await w.asLearner({ action: 'story-edition-urls', chapterIds: Array.from({ length: 200 }, () => id), languageId: 32767 })).status).toBe(200)
  })

  it('deletes unused editions in the cleanup and reports how many', async () => {
    const w = setup()
    w.storage.put('editions', editionKey('c'.repeat(64)), 'x', { contentType: 'application/json', lastModified: LONG_AGO })
    const response = await w.call({ action: 'cleanup' }, { 'x-cleanup-secret': SECRET })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ expiredUploads: 0, storyEditionOrphansDeleted: 1 })
    expect(w.storage.keys('editions')).toEqual([])
  })

  it('still finishes the cleanup of media when the editions bucket cannot be listed', async () => {
    const w = setup()
    w.storage.failNext('list', new StorageError('NoSuchBucket', 404, false), { bucket: 'editions' })
    const response = await w.asEditor({ action: 'cleanup' })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ expiredUploads: 0, orphansDeleted: { public: 0, uploads: 0, private: 0 }, storyEditionOrphansDeleted: null })
  })

  it('leaves the editions bucket alone when a learner asks for the cleanup', async () => {
    const w = setup()
    w.storage.put('editions', editionKey('c'.repeat(64)), 'x', { contentType: 'application/json', lastModified: LONG_AGO })
    expect((await w.asLearner({ action: 'cleanup' })).status).toBe(403)
    expect(w.storage.keys('editions')).toHaveLength(1)
  })
})

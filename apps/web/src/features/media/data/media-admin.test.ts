import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import {
  deleteMedia,
  getMediaAssetUsages,
  listMedia,
  listMediaContextEntities,
  listMediaPage,
  listMediaRules,
  MediaRequestError,
  publishMedia,
  publishMediaBatch,
  putWithProgress,
  readMediaUrl,
  unpublishMedia,
  updateMediaAssetContext,
  uploadMedia,
} from './media-admin'

const file = new File(['abc'], 'lesson 1.mp3', { type: 'audio/mpeg' })
const GRANT = { uploadId: 'u1', kind: 'audio', upload: { url: 'https://r2.example/uploads/u1?sig', method: 'PUT', headers: { 'Content-Type': 'audio/mpeg' }, expiresAt: '2026-11-11T00:05:00Z' } }

type Answer = { data?: unknown; error?: unknown }
const refusal = (status: number, error: { code: string; message?: string; sqlstate?: string }) => ({ context: new Response(JSON.stringify({ error: { message: 'no', ...error } }), { status }) })

function fakeClient(answers: Answer[] = [], rpcResult: Answer = { data: [] }) {
  const queue = [...answers]
  const invoke = vi.fn().mockImplementation(() => Promise.resolve({ data: null, error: null, ...(queue.shift() ?? {}) }))
  const rpc = vi.fn().mockResolvedValue({ data: null, error: null, ...rpcResult })
  return { client: { functions: { invoke }, rpc } as unknown as SupabaseClient, invoke, rpc }
}

const okPut = () => Promise.resolve(new Response(null, { status: 200 }))

describe('media admin data: reading', () => {
  it('lists files with the status as a boolean and the size as a number', async () => {
    const { client } = fakeClient([], { data: [{ id: 'm1', object_path: 'm1.mp3', kind: 'audio', mime_type: 'audio/mpeg', size_bytes: '1000', original_name: 'a.mp3', status: 'published', created_at: '2026-11-10T00:00:00Z' }] })
    await expect(listMedia(client)).resolves.toEqual([
      {
        id: 'm1',
        objectPath: 'm1.mp3',
        kind: 'audio',
        mimeType: 'audio/mpeg',
        sizeBytes: 1000,
        originalName: 'a.mp3',
        published: true,
        createdAt: '2026-11-10T00:00:00Z',
        module: null,
        contextEntityType: null,
        contextEntityId: null,
        contextEntityLabel: null,
        usageCount: 0,
        publishedUsageCount: 0,
      },
    ])
  })

  it('reads the allowed types and their limits from the server', async () => {
    const { client, rpc } = fakeClient([], { data: [{ mime_type: 'video/mp4', kind: 'video', extension: 'mp4', max_bytes: '104857600' }] })
    await expect(listMediaRules(client)).resolves.toEqual([{ mimeType: 'video/mp4', kind: 'video', extension: 'mp4', maxBytes: 104857600 }])
    expect(rpc).toHaveBeenCalledWith('fc_media_get_media_rules')
  })
})

describe('media admin data: upload', () => {
  it('asks the function for a URL, PUTs the file there, then asks it to verify and register', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }, { data: { assetId: 'u1' } }])
    const putFile = vi.fn(okPut)
    await expect(uploadMedia(client, file, 'lesson 1.mp3', { putFile })).resolves.toBe('u1')
    expect(invoke).toHaveBeenNthCalledWith(1, 'media', { body: { action: 'upload-url', mimeType: 'audio/mpeg', size: 3, name: 'lesson 1.mp3' } })
    expect(putFile).toHaveBeenCalledWith(GRANT.upload.url, { 'Content-Type': 'audio/mpeg' }, file, {})
    expect(invoke).toHaveBeenNthCalledWith(2, 'media', { body: { action: 'complete-upload', uploadId: 'u1' } })
  })

  it('passes module and entity context on system upload when provided', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }, { data: { assetId: 'u1' } }])
    await uploadMedia(client, file, 'a', { putFile: okPut, context: { module: 'stories', entityType: 'story', entityId: 's1' } })
    expect(invoke).toHaveBeenNthCalledWith(1, 'media', {
      body: { action: 'upload-url', mimeType: 'audio/mpeg', size: 3, name: 'a', module: 'stories', entityType: 'story', entityId: 's1' },
    })
  })

  it('asks for the own space of the caller when told so (a teacher, WBS-EDU-UI-011), and passes a full quota on', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }, { data: { assetId: 'u1' } }])
    await uploadMedia(client, file, 'a', { putFile: okPut, space: 'personal' })
    expect(invoke).toHaveBeenNthCalledWith(1, 'media', { body: { action: 'upload-url', mimeType: 'audio/mpeg', size: 3, name: 'a', space: 'personal' } })
    const full = fakeClient([{ error: refusal(409, { code: 'quota_exceeded', sqlstate: '53100' }) }])
    await expect(uploadMedia(full.client, file, 'a', { putFile: okPut, space: 'personal' })).rejects.toMatchObject({ code: '53100' })
  })

  it('sends no role, user id, storage key or credential: the function decides all of that', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }, { data: { assetId: 'u1' } }])
    await uploadMedia(client, file, 'a', { putFile: okPut })
    for (const [, options] of invoke.mock.calls as [string, { body: Record<string, unknown> }][]) {
      expect(Object.keys(options.body).every((key) => ['action', 'mimeType', 'size', 'name', 'uploadId'].includes(key))).toBe(true)
    }
  })

  it('does not register a file whose upload to storage failed', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }])
    await expect(uploadMedia(client, file, 'a', { putFile: () => Promise.resolve(new Response(null, { status: 403 })) })).rejects.toMatchObject({ code: 'upload_failed' })
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it('lets a failed PUT through as an error instead of hiding a network failure', async () => {
    const { client } = fakeClient([{ data: GRANT }])
    await expect(uploadMedia(client, file, 'a', { putFile: () => Promise.reject(new TypeError('Failed to fetch')) })).rejects.toThrow('Failed to fetch')
  })

  it('stops before any PUT when the function refuses the request, keeping the database SQLSTATE as the code', async () => {
    const { client } = fakeClient([{ error: refusal(422, { code: 'rule_violation', sqlstate: '23514' }) }])
    const putFile = vi.fn(okPut)
    await expect(uploadMedia(client, file, 'a', { putFile })).rejects.toMatchObject({ code: '23514' })
    expect(putFile).not.toHaveBeenCalled()
  })

  it('reports a file the server rejected after upload with the function code', async () => {
    const { client } = fakeClient([{ data: GRANT }, { error: refusal(422, { code: 'rejected' }) }])
    const failure = await uploadMedia(client, file, 'a', { putFile: okPut }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(MediaRequestError)
    expect(failure).toMatchObject({ code: 'rejected' })
  })

  it('retries "not ready" while storage settles, then succeeds', async () => {
    const { client, invoke } = fakeClient([{ data: GRANT }, { error: refusal(409, { code: 'not_ready' }) }, { data: { assetId: 'u1' } }])
    await expect(uploadMedia(client, file, 'a', { putFile: okPut, pauseMs: 0 })).resolves.toBe('u1')
    expect(invoke).toHaveBeenCalledTimes(3)
  })

  it('gives up after the attempts, and never retries another refusal', async () => {
    const notReady = fakeClient([{ data: GRANT }, { error: refusal(409, { code: 'not_ready' }) }, { error: refusal(409, { code: 'not_ready' }) }])
    await expect(uploadMedia(notReady.client, file, 'a', { putFile: okPut, pauseMs: 0, completeAttempts: 2 })).rejects.toMatchObject({ code: 'not_ready' })
    expect(notReady.invoke).toHaveBeenCalledTimes(3)
    const other = fakeClient([{ data: GRANT }, { error: refusal(403, { code: 'forbidden', sqlstate: '42501' }) }])
    await expect(uploadMedia(other.client, file, 'a', { putFile: okPut, pauseMs: 0 })).rejects.toMatchObject({ code: '42501' })
    expect(other.invoke).toHaveBeenCalledTimes(2)
  })

  it('reports an unreachable function as such', async () => {
    const { client } = fakeClient([{ error: new Error('network') }])
    await expect(uploadMedia(client, file, 'a', { putFile: okPut })).rejects.toMatchObject({ code: 'unreachable' })
  })
})

describe('media admin data: publish, unpublish, delete, read', () => {
  it('publishes with just the id: the server decides where the file goes', async () => {
    const { client, invoke } = fakeClient([{ data: { id: 'm1', url: 'https://media/m1.mp3' } }])
    await publishMedia(client, 'm1')
    expect(invoke).toHaveBeenCalledWith('media', { body: { action: 'publish', id: 'm1' } })
  })

  it('surfaces a refusal to publish with its SQLSTATE', async () => {
    const { client } = fakeClient([{ error: refusal(422, { code: 'rule_violation', sqlstate: '23514' }) }])
    await expect(publishMedia(client, 'm1')).rejects.toMatchObject({ code: '23514' })
  })

  it('tells when cleanup in storage is still pending after an unpublish or a delete', async () => {
    const unpublished = fakeClient([{ data: { id: 'm1', cleanupPending: true } }])
    await expect(unpublishMedia(unpublished.client, 'm1')).resolves.toEqual({ id: 'm1', cleanupPending: true })
    expect(unpublished.invoke).toHaveBeenCalledWith('media', { body: { action: 'unpublish', id: 'm1' } })
    const deleted = fakeClient([{ data: { id: 'm1', cleanupPending: false } }])
    await expect(deleteMedia(deleted.client, 'm1')).resolves.toEqual({ id: 'm1', cleanupPending: false })
    expect(deleted.invoke).toHaveBeenCalledWith('media', { body: { action: 'delete', id: 'm1' } })
  })

  it('asks the function for a URL to look at a file', async () => {
    const { client, invoke } = fakeClient([{ data: { url: 'https://r2.example/signed', expiresAt: 'x' } }])
    await expect(readMediaUrl(client, 'm1')).resolves.toBe('https://r2.example/signed')
    expect(invoke).toHaveBeenCalledWith('media', { body: { action: 'read-url', id: 'm1' } })
  })

  it('publishes a batch of ids and returns per-item results and summary', async () => {
    const payload = { results: [{ id: 'm1', status: 'published', url: 'https://media/m1.mp3' }], summary: { total: 1, published: 1, alreadyPublished: 0, failed: 0 } }
    const { client, invoke } = fakeClient([{ data: payload }])
    await expect(publishMediaBatch(client, ['m1'])).resolves.toEqual(payload)
    expect(invoke).toHaveBeenCalledWith('media', { body: { action: 'publish-batch', ids: ['m1'] } })
  })

  it('lists context entities, reads asset usages, and updates asset context via RPC', async () => {
    const entitiesClient = fakeClient([], { data: [{ module: 'stories', entity_type: 'story', entity_id: 's1', label: 'Story 1', sublabel: null, media_count: '2' }] })
    await expect(listMediaContextEntities(entitiesClient.client, 'stories')).resolves.toEqual([
      { module: 'stories', entityType: 'story', entityId: 's1', label: 'Story 1', sublabel: null, mediaCount: 2 },
    ])
    expect(entitiesClient.rpc).toHaveBeenCalledWith('fc_media_list_context_entities', { p_module: 'stories', p_search: null })

    const usagesClient = fakeClient([], { data: [{ module: 'stories', entity_type: 'story', entity_id: 's1', entity_label: 'Story 1', role: 'story_cover', usage_state: 'published' }] })
    await expect(getMediaAssetUsages(usagesClient.client, 'm1')).resolves.toEqual([
      { module: 'stories', entityType: 'story', entityId: 's1', entityLabel: 'Story 1', role: 'story_cover', usageState: 'published' },
    ])
    expect(usagesClient.rpc).toHaveBeenCalledWith('fc_media_get_asset_usages', { p_id: 'm1' })

    const updateClient = fakeClient([], { data: null })
    await updateMediaAssetContext(updateClient.client, 'm1', { module: 'ebooks', entityType: 'ebook', entityId: 'b1' })
    expect(updateClient.rpc).toHaveBeenCalledWith('fc_media_update_asset_context', {
      p_id: 'm1',
      p_module: 'ebooks',
      p_entity_type: 'ebook',
      p_entity_id: 'b1',
    })
  })
})

function fakeXhr() {
  const xhr = {
    open: vi.fn(),
    setRequestHeader: vi.fn(),
    send: vi.fn(),
    status: 0,
    upload: { onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null },
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    onabort: null as (() => void) | null,
    abort: vi.fn(() => xhr.onabort?.()),
    progress: (loaded: number, total: number) => xhr.upload.onprogress?.({ lengthComputable: true, loaded, total }),
    finish: (status: number) => {
      xhr.status = status
      xhr.onload?.()
    },
    fail: () => xhr.onerror?.(),
  }
  return xhr
}

describe('media admin data: progress and cancel', () => {
  it('PUTs with the signed headers and reports the share sent', async () => {
    const xhr = fakeXhr()
    const onProgress = vi.fn()
    const put = putWithProgress('https://r2/u1', { 'Content-Type': 'audio/mpeg' }, file, { onProgress }, () => xhr as never)
    expect(xhr.open).toHaveBeenCalledWith('PUT', 'https://r2/u1')
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('Content-Type', 'audio/mpeg')
    expect(xhr.send).toHaveBeenCalledWith(file)
    xhr.progress(1, 4)
    xhr.progress(4, 4)
    xhr.finish(200)
    await expect(put).resolves.toEqual({ ok: true })
    expect(onProgress.mock.calls).toEqual([[0.25], [1]])
  })

  it('answers a refused PUT as not ok and a network failure as an error', async () => {
    const refused = fakeXhr()
    const put = putWithProgress('u', {}, file, {}, () => refused as never)
    refused.finish(403)
    await expect(put).resolves.toEqual({ ok: false })
    const broken = fakeXhr()
    const failing = putWithProgress('u', {}, file, {}, () => broken as never)
    broken.fail()
    await expect(failing).rejects.toBeInstanceOf(TypeError)
  })

  it('cancels the PUT on the signal, and never registers the file', async () => {
    const xhr = fakeXhr()
    const controller = new AbortController()
    const put = putWithProgress('u', {}, file, { signal: controller.signal }, () => xhr as never)
    controller.abort()
    await expect(put).rejects.toMatchObject({ code: 'aborted' })
    expect(xhr.abort).toHaveBeenCalled()

    const { client, invoke } = fakeClient([{ data: GRANT }, { data: { assetId: 'u1' } }])
    const later = new AbortController()
    const putFile = vi.fn(async () => {
      later.abort()
      return { ok: true }
    })
    await expect(uploadMedia(client, file, 'a', { putFile, signal: later.signal })).rejects.toMatchObject({ code: 'aborted' })
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it('does not even start when cancelled already', async () => {
    const controller = new AbortController()
    controller.abort()
    const xhr = fakeXhr()
    await expect(putWithProgress('u', {}, file, { signal: controller.signal }, () => xhr as never)).rejects.toMatchObject({ code: 'aborted' })
    expect(xhr.send).not.toHaveBeenCalled()
  })
})

describe('listMediaPage', () => {
  it('sends the table state including module, entity, and usage filters and maps the rows with the total', async () => {
    const record = {
      id: 'm1',
      object_path: 'm1.mp3',
      kind: 'audio',
      mime_type: 'audio/mpeg',
      size_bytes: '2048',
      original_name: 'a.mp3',
      status: 'published',
      created_at: '2026-11-10T00:00:00Z',
      module: 'stories',
      context_entity_type: 'story',
      context_entity_id: '11111111-1111-4111-8111-111111111111',
      context_entity_label: 'Story 1',
      usage_count: '2',
      published_usage_count: '1',
      total: '31',
    }
    const rpc = vi.fn().mockResolvedValue({ data: [record], error: null })
    const page = await listMediaPage(
      { rpc } as unknown as SupabaseClient,
      {
        search: 'a',
        filters: {
          kind: 'audio',
          state: 'published',
          module: 'stories',
          entity: 'story:11111111-1111-4111-8111-111111111111',
          usage: 'in_use',
        },
        sort: { key: 'size', dir: 'asc' },
        page: 2,
        size: 20,
      },
    )
    expect(rpc).toHaveBeenCalledWith('fc_media_list_media_page', {
      p_search: 'a',
      p_kind: 'audio',
      p_state: 'published',
      p_sort: 'size_asc',
      p_limit: 20,
      p_offset: 20,
      p_module: 'stories',
      p_entity_type: 'story',
      p_entity_id: '11111111-1111-4111-8111-111111111111',
      p_usage: 'in_use',
    })
    expect(page).toEqual({
      rows: [
        {
          id: 'm1',
          objectPath: 'm1.mp3',
          kind: 'audio',
          mimeType: 'audio/mpeg',
          sizeBytes: 2048,
          originalName: 'a.mp3',
          published: true,
          createdAt: '2026-11-10T00:00:00Z',
          module: 'stories',
          contextEntityType: 'story',
          contextEntityId: '11111111-1111-4111-8111-111111111111',
          contextEntityLabel: 'Story 1',
          usageCount: 2,
          publishedUsageCount: 1,
        },
      ],
      total: 31,
    })
  })
})

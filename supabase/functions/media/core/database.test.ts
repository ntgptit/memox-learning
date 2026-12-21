import { describe, expect, it, vi } from 'vitest'

import { createRpcDatabase, type RpcClient } from './database.ts'
import { MediaError } from './errors.ts'

function client(result: { data?: unknown; error?: { code?: string; message: string } | null }): { client: RpcClient; rpc: ReturnType<typeof vi.fn> } {
  const rpc = vi.fn().mockResolvedValue({ data: result.data ?? null, error: result.error ?? null })
  return { client: { rpc } as unknown as RpcClient, rpc }
}

describe('createRpcDatabase', () => {
  it('begins an upload with the verified actor and the declared values, and reads the ticket', async () => {
    const { client: rpcClient, rpc } = client({ data: [{ upload_key: 'uploads/i', final_key: 'i.mp3', expires_at: '2026-11-11T00:05:00Z', kind: 'audio' }] })
    const ticket = await createRpcDatabase(rpcClient).beginUpload('actor', { id: 'i', mimeType: 'audio/mpeg', size: 10, name: 'a', ttlSeconds: 300 })
    expect(rpc).toHaveBeenCalledWith('fc_media_begin_upload', { p_actor: 'actor', p_id: 'i', p_mime: 'audio/mpeg', p_size: 10, p_name: 'a', p_ttl_seconds: 300 })
    expect(ticket).toEqual({ uploadKey: 'uploads/i', finalKey: 'i.mp3', expiresAt: new Date('2026-11-11T00:05:00Z'), kind: 'audio' })
  })

  it('sends the personal space only when asked, so the system library still calls the old signature', async () => {
    const { client: rpcClient, rpc } = client({ data: [{ upload_key: 'uploads/i', final_key: 'i.png', expires_at: '2026-11-11T00:05:00Z', kind: 'image' }] })
    await createRpcDatabase(rpcClient).beginUpload('actor', { id: 'i', mimeType: 'image/png', size: 10, name: 'a', ttlSeconds: 300, space: 'personal' })
    expect(rpc).toHaveBeenCalledWith('fc_media_begin_upload', { p_actor: 'actor', p_id: 'i', p_mime: 'image/png', p_size: 10, p_name: 'a', p_ttl_seconds: 300, p_space: 'personal' })
    await createRpcDatabase(rpcClient).beginUpload('actor', { id: 'j', mimeType: 'image/png', size: 10, name: 'a', ttlSeconds: 300, space: 'system' })
    expect(rpc.mock.calls[1]?.[1]).not.toHaveProperty('p_space')
    await createRpcDatabase(rpcClient).beginUpload('actor', { id: 'k', mimeType: 'image/png', size: 10, name: 'a', ttlSeconds: 300, space: 'avatar' })
    expect(rpc.mock.calls[2]?.[1]).toMatchObject({ p_space: 'avatar' })
  })

  it('maps SQLSTATEs to caller-facing errors', async () => {
    const cases: [string, string, number][] = [['42501', 'forbidden', 403], ['22023', 'not_found', 404], ['23514', 'rule_violation', 422], ['23503', 'conflict', 409], ['23505', 'conflict', 409], ['53400', 'too_many', 429], ['53100', 'quota_exceeded', 409], ['XX000', 'internal', 500]]
    for (const [code, expected, status] of cases) {
      const failure = await createRpcDatabase(client({ error: { code, message: 'x' } }).client).rules().catch((error: unknown) => error)
      expect(failure).toBeInstanceOf(MediaError)
      expect(failure).toMatchObject({ code: expected, status, sqlstate: code })
    }
  })

  it('keeps the database message out of an internal error but remembers it for the log', async () => {
    const failure = (await createRpcDatabase(client({ error: { code: 'XX000', message: 'relation "secret_table" does not exist' } }).client).rules().catch((error: unknown) => error)) as MediaError
    expect(failure.message).not.toContain('secret_table')
    expect((failure.cause as Error).message).toContain('secret_table')
  })

  it('reads a completion outcome, key sets, tasks and the optional resolve row', async () => {
    expect(await createRpcDatabase(client({ data: 'registered' }).client).completeUpload('a', 'i', { mimeType: 'audio/mpeg', size: 1, sniffedFormat: 'mp3' })).toBe('registered')
    expect([...(await createRpcDatabase(client({ data: ['a.mp3', 'b.mp3'] }).client).publicKeys())]).toEqual(['a.mp3', 'b.mp3'])
    expect([...(await createRpcDatabase(client({ data: null }).client).privateKeys())]).toEqual([])
    expect(await createRpcDatabase(client({ data: [{ task_id: 7, kind: 'purge_cdn', object_key: 'a.mp3' }] }).client).unpublish('a', 'i')).toEqual([{ id: 7, kind: 'purge_cdn', objectKey: 'a.mp3' }])
    expect(await createRpcDatabase(client({ data: [] }).client).resolve('a', 'i')).toBeNull()
    expect(await createRpcDatabase(client({ data: [{ object_path: 'a.mp3', mime_type: 'audio/mpeg', status: 'published', is_editor: false }] }).client).resolve('a', 'i')).toEqual({ objectPath: 'a.mp3', mimeType: 'audio/mpeg', status: 'published', isEditor: false })
    expect(await createRpcDatabase(client({ data: true }).client).isEditor('a')).toBe(true)
  })

  it('never sends a role: the actor id is the only thing that identifies the caller', async () => {
    const { client: rpcClient, rpc } = client({ data: [] })
    await createRpcDatabase(rpcClient).remove('actor', 'id')
    expect(rpc).toHaveBeenCalledWith('fc_media_delete_asset', { p_actor: 'actor', p_id: 'id' })
  })

  it('forwards optional module and entity context on beginUpload only when set', async () => {
    const { client: rpcClient, rpc } = client({ data: [{ upload_key: 'uploads/i', final_key: 'i.png', expires_at: '2026-11-11T00:05:00Z', kind: 'image' }] })
    await createRpcDatabase(rpcClient).beginUpload('actor', {
      id: 'i',
      mimeType: 'image/png',
      size: 10,
      name: 'cover.png',
      ttlSeconds: 300,
      module: 'stories',
      entityType: 'story',
      entityId: '10000000-0000-4000-8000-000000000001',
    })
    expect(rpc).toHaveBeenCalledWith('fc_media_begin_upload', {
      p_actor: 'actor',
      p_id: 'i',
      p_mime: 'image/png',
      p_size: 10,
      p_name: 'cover.png',
      p_ttl_seconds: 300,
      p_module: 'stories',
      p_entity_type: 'story',
      p_entity_id: '10000000-0000-4000-8000-000000000001',
    })
  })
})

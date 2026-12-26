import { describe, expect, it, vi } from 'vitest'

import type { RpcClient } from './database.ts'
import { MediaError } from './errors.ts'
import { createStoryEditionDatabase } from './story-edition-database.ts'

function client(result: { data?: unknown; error?: { code?: string; message: string } | null }): { client: RpcClient; rpc: ReturnType<typeof vi.fn> } {
  const rpc = vi.fn().mockResolvedValue({ data: result.data ?? null, error: result.error ?? null })
  return { client: { rpc } as unknown as RpcClient, rpc }
}

const CHAPTER = '00000000-0000-4000-8000-00000000c001'
const HASH = 'a'.repeat(64)

describe('createStoryEditionDatabase', () => {
  it('reads the waiting editions with the service client', async () => {
    const service = client({ data: [{ chapter_id: CHAPTER, language_id: 3, content_hash: HASH, byte_size: 12, body: '{"a": "한"}' }] })
    const asUser = vi.fn()
    const waiting = await createStoryEditionDatabase(service.client, asUser).unpublished(10)
    expect(service.rpc).toHaveBeenCalledWith('fc_stories_list_unpublished_chapter_editions', { p_limit: 10 })
    expect(waiting).toEqual([{ chapterId: CHAPTER, languageId: 3, contentHash: HASH, byteSize: 12, body: '{"a": "한"}' }])
    expect(asUser).not.toHaveBeenCalled()
  })

  it('records a publication with the service client and reports whether a row was written', async () => {
    const written = client({ data: true })
    expect(await createStoryEditionDatabase(written.client, vi.fn()).markPublished(CHAPTER, 3, HASH)).toBe(true)
    expect(written.rpc).toHaveBeenCalledWith('fc_stories_mark_chapter_edition_published', { p_chapter_id: CHAPTER, p_language_id: 3, p_content_hash: HASH })
    expect(await createStoryEditionDatabase(client({ data: false }).client, vi.fn()).markPublished(CHAPTER, 3, HASH)).toBe(false)
    expect(await createStoryEditionDatabase(client({ data: null }).client, vi.fn()).markPublished(CHAPTER, 3, HASH)).toBe(false)
  })

  it('asks for the keys as the caller, never with the service client', async () => {
    const service = client({ data: [] })
    const user = client({ data: [{ chapter_id: CHAPTER, language_id: 3, published_hash: HASH, published_byte_size: 40 }] })
    const asUser = vi.fn().mockReturnValue(user.client)
    const keys = await createStoryEditionDatabase(service.client, asUser).keys('caller-token', [CHAPTER], 3)
    expect(asUser).toHaveBeenCalledWith('caller-token')
    expect(user.rpc).toHaveBeenCalledWith('fc_stories_list_chapter_edition_keys', { p_chapter_ids: [CHAPTER], p_language_id: 3 })
    expect(keys).toEqual([{ chapterId: CHAPTER, languageId: 3, hash: HASH, byteSize: 40 }])
    expect(service.rpc).not.toHaveBeenCalled()
  })

  it('lists the hashes no edition uses with the service client', async () => {
    const service = client({ data: [HASH] })
    expect(await createStoryEditionDatabase(service.client, vi.fn()).unreferencedHashes([HASH, 'b'.repeat(64)])).toEqual([HASH])
    expect(service.rpc).toHaveBeenCalledWith('fc_stories_list_unreferenced_edition_hashes', { p_hashes: [HASH, 'b'.repeat(64)] })
  })

  it('turns a refusal of the database into a caller-facing error', async () => {
    const user = client({ error: { code: '42501', message: 'sign in to read stories' } })
    const failure = await createStoryEditionDatabase(client({}).client, () => user.client).keys('t', [CHAPTER], 3).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(MediaError)
    expect(failure).toMatchObject({ code: 'forbidden', status: 403 })
  })
})

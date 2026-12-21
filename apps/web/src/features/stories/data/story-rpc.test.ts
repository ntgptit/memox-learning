import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { fetchChapterParagraphs } from './story-rpc'

describe('fetchChapterParagraphs', () => {
  it('returns the paragraphs of the published chapter', async () => {
    const paragraphs = [{ id: 'p1', chapter_id: 'c1', position: 1, kind: 'divider', body: null, asset_id: null, caption: null }]
    const client = { rpc: vi.fn().mockResolvedValue({ data: { chapter: { id: 'c1' }, paragraphs }, error: null }) } as unknown as SupabaseClient
    await expect(fetchChapterParagraphs(client, 'c1', 901)).resolves.toEqual(paragraphs)
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_get_chapter', { p_id: 'c1', p_language_id: 901 })
  })

  it('throws the refusal', async () => {
    const refusal = { code: '22023' }
    const client = { rpc: vi.fn().mockResolvedValue({ data: null, error: refusal }) } as unknown as SupabaseClient
    await expect(fetchChapterParagraphs(client, 'c1', null)).rejects.toBe(refusal)
  })
})

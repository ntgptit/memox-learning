import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { cloneDeck, getPreview, listLibrary } from './curated-library'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('curated library data', () => {
  it('lists published decks with the learner\'s own copies', async () => {
    const client = clientReturning({
      data: [{ id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'Greetings', second_name: 'Chào hỏi', description: 'Basic', version: 2, card_count: '3', source_name: 'Our team', tags: [{ kind: 'exam', name: 'TOPIK I' }], my_copies: '1', my_latest_version: 1 }],
      error: null,
    })
    const decks = await listLibrary(client)
    expect(client.rpc).toHaveBeenCalledWith('fc_content_list_curated_decks')
    expect(decks).toEqual([
      { id: 'd1', firstLanguageId: 1, secondLanguageId: 2, firstName: 'Greetings', secondName: 'Chào hỏi', description: 'Basic', version: 2, cardCount: 3, sourceName: 'Our team', tags: [{ kind: 'exam', name: 'TOPIK I' }], myCopies: 1, myLatestVersion: 1 },
    ])
  })

  it('reads a preview, or null for a deck that is not published', async () => {
    const preview = await getPreview(
      clientReturning({ data: { id: 'd1', first_language_id: 1, second_language_id: 2, first_name: 'G', second_name: 'C', description: '', version: 1, source_name: 'Our team', card_count: 5, cards: [{ first_text: 'hello', first_transcription: null, first_example: null, second_text: 'xin chào', second_transcription: null, second_example: null }] }, error: null }),
      'd1',
    )
    expect(preview?.cardCount).toBe(5)
    expect(preview?.cards).toEqual([{ firstText: 'hello', firstTranscription: null, firstExample: null, secondText: 'xin chào', secondTranscription: null, secondExample: null }])
    await expect(getPreview(clientReturning({ data: null, error: null }), 'x')).resolves.toBeNull()
  })

  it('clones a deck and returns the new deck id', async () => {
    const client = clientReturning({ data: 'new-deck', error: null })
    await expect(cloneDeck(client, 'd1')).resolves.toBe('new-deck')
    expect(client.rpc).toHaveBeenCalledWith('fc_content_clone_curated_deck', { p_id: 'd1' })
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '22023' }
    await expect(cloneDeck(clientReturning({ data: null, error: refusal }), 'd1')).rejects.toBe(refusal)
  })
})

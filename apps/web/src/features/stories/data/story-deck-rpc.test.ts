import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { getEditorChapter, getEditorStory } from './story-editor-rpc'
import { findDeckCards, setDeckMatchDisabled, setStoryDecks } from './story-deck-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('story deck calls (STY-55, STY-56, STY-60, AC-ST09)', () => {
  it('reads the linked decks and the options with the story', async () => {
    const client = clientReturning({
      data: {
        story: { id: 's1', title: 'T', description: '', cover_asset_id: null, text_language_id: 5, translation_language_ids: [1], level_tag_id: null, is_learnable: true, is_completed: false, status: 'draft', first_published_at: null, tag_ids: [] },
        chapters: [],
        decks: [{ id: 'd1', name: 'Food', status: 'published', card_count: '12', language_id: 1 }],
        deck_options: [{ id: 'd1', name: 'Food', card_count: 12, language_id: 1 }, { id: 'd2', name: 'School', card_count: 3, language_id: 4 }],
      },
      error: null,
    })
    const story = await getEditorStory(client, 's1')
    expect(story.decks).toEqual({
      linked: [{ id: 'd1', name: 'Food', cardCount: 12, languageId: 1 }],
      options: [{ id: 'd1', name: 'Food', cardCount: 12, languageId: 1 }, { id: 'd2', name: 'School', cardCount: 3, languageId: 4 }],
    })
  })

  it('reads the deck matches of each block with the chapter', async () => {
    const client = clientReturning({
      data: {
        chapter: { id: 'c1', story_id: 's1', position: 1, title: 'One', status: 'draft', first_published_at: null, word_count: 2, updated_at: 'u' },
        is_learnable: true,
        blocks: [{ id: 'b1', kind: 'text', text: 'cat dog', marks: [], asset_id: null, caption: null, terms: [], deck_terms: [{ id: 'm1', start: 4, length: 3, meanings: { 1: 'chó' }, transcription: null, card_id: 'k', is_disabled: true }] }],
      },
      error: null,
    })
    const content = await getEditorChapter(client, 'c1')
    expect(content.deckMatchesOf).toEqual({ b1: [{ id: 'm1', start: 4, length: 3, meanings: { 1: 'chó' }, transcription: null, isDisabled: true }] })
  })

  it('links decks in order, turns a match off and looks a word up', async () => {
    const client = clientReturning({ data: { decks: '2', terms: 7 }, error: null })
    expect(await setStoryDecks(client, 's1', ['d2', 'd1'])).toEqual({ decks: 2, terms: 7 })
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_set_story_decks', { p_story_id: 's1', p_deck_ids: ['d2', 'd1'] })
    await setDeckMatchDisabled(client, 'm1', true)
    expect(client.rpc).toHaveBeenLastCalledWith('fc_stories_set_term_disabled', { p_id: 'm1', p_is_disabled: true })
    const lookup = clientReturning({ data: [{ id: 'k', front: '사과', meaning: 'apple', transcription: null, part_of_speech_id: 2, deck_name: 'Food', language_id: 1 }], error: null })
    expect(await findDeckCards(lookup, 's1', '사과를')).toEqual([{ id: 'k', front: '사과', meaning: 'apple', transcription: null, partOfSpeechId: 2, deckName: 'Food', languageId: 1 }])
    expect(lookup.rpc).toHaveBeenCalledWith('fc_stories_find_deck_cards', { p_story_id: 's1', p_word: '사과를' })
  })

  it('throws what the server refused', async () => {
    await expect(setStoryDecks(clientReturning({ data: null, error: { code: '23514' } }), 's1', ['d3'])).rejects.toEqual({ code: '23514' })
  })
})

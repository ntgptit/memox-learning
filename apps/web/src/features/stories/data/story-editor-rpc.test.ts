import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { getEditorChapter, getEditorStory, listEditorStories, listEditorStoriesPage, publishDraftChapters, saveChapterContent, saveStory, setChapterStatus, setStoryIllustration, createStoryWithIllustration } from './story-editor-rpc'
import { toEditorBlocks } from '../domain/story-editor-blocks'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('story editor calls', () => {
  it('lists stories with numbers as numbers', async () => {
    const client = clientReturning({
      data: { total: '1', items: [{ id: 's1', title: 'T', status: 'draft', is_learnable: true, is_completed: false, text_language_id: 5, cover_asset_id: null, updated_at: 'u', chapter_count: '2', published_chapter_count: 0 }] },
      error: null,
    })
    const page = await listEditorStories(client, { search: 'x', status: null, limit: 20, offset: 40 })
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_list_stories_editor', { p_search: 'x', p_status: null, p_limit: 20, p_offset: 40 })
    expect(page).toEqual({ total: 1, items: [expect.objectContaining({ id: 's1', isLearnable: true, chapterCount: 2, publishedChapterCount: 0 })] })
  })

  it('reads the picture of each story, and a missing or out-of-set key as null (ADR 0009, C7 ii)', async () => {
    const row = { title: 'T', status: 'draft', is_learnable: false, is_completed: false, text_language_id: 5, cover_asset_id: null, updated_at: 'u', chapter_count: 0, published_chapter_count: 0 }
    const client = clientReturning({ data: { total: 3, items: [{ ...row, id: 'a', illustration_key: 9 }, { ...row, id: 'b', illustration_key: 40 }, { ...row, id: 'c' }] }, error: null })
    const page = await listEditorStories(client, { search: '', status: null, limit: 20, offset: 0 })
    expect(page.items.map((item) => item.illustrationKey)).toEqual([9, null, null])
  })

  it('publishes every draft chapter of a story and reads the counts as numbers', async () => {
    const client = clientReturning({ data: { published: '38', skipped: 2 }, error: null })
    await expect(publishDraftChapters(client, 's1')).resolves.toEqual({ published: 38, skipped: 2 })
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_publish_draft_chapters', { p_story_id: 's1' })
    await expect(publishDraftChapters(clientReturning({ data: null, error: { code: '42501' } }), 's1')).rejects.toMatchObject({ code: '42501' })
  })

  it('sets the picture of a story through its own RPC, null included', async () => {
    const client = clientReturning({ data: null, error: null })
    await setStoryIllustration(client, 's1', 21)
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_set_story_illustration', { p_story_id: 's1', p_illustration_key: 21 })
    await setStoryIllustration(client, 's1', null)
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_set_story_illustration', { p_story_id: 's1', p_illustration_key: null })
    await expect(setStoryIllustration(clientReturning({ data: null, error: { code: '42501' } }), 's1', 3)).rejects.toMatchObject({ code: '42501' })
  })

  it('creates a story then sets its picture; a refused picture neither undoes nor repeats the create (ST-A-STORY-NEW-PICTURE-NOT-SAVED, C7 iii)', async () => {
    const draft = { id: null, title: 'T', description: '', coverAssetId: null, textLanguageId: 3, translationLanguageIds: [], levelTagId: null, isLearnable: false, isCompleted: false, tagIds: [] }
    const rpc = vi.fn().mockResolvedValueOnce({ data: 's9', error: null }).mockResolvedValueOnce({ data: null, error: { code: '42501' } })
    await expect(createStoryWithIllustration({ rpc } as unknown as SupabaseClient, draft, 6)).resolves.toEqual({ id: 's9', illustrationSaved: false })
    expect(rpc.mock.calls.map(([fn]) => fn)).toEqual(['fc_stories_save_story', 'fc_stories_set_story_illustration'])
    const plain = vi.fn().mockResolvedValue({ data: 's10', error: null })
    await expect(createStoryWithIllustration({ rpc: plain } as unknown as SupabaseClient, draft, null)).resolves.toEqual({ id: 's10', illustrationSaved: true })
    expect(plain).toHaveBeenCalledTimes(1)
  })

  it('reads a table page: the status filter, the page offset and the total', async () => {
    const client = clientReturning({ data: { total: 41, items: [] }, error: null })
    const page = await listEditorStoriesPage(client, { search: '', filters: { status: 'hidden' }, sort: { key: 'updated', dir: 'desc' }, page: 3, size: 20 })
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_list_stories_editor', { p_search: '', p_status: 'hidden', p_limit: 20, p_offset: 40 })
    expect(page).toEqual({ rows: [], total: 41 })
  })

  it('reads a story into a draft and its chapters', async () => {
    const client = clientReturning({
      data: {
        story: { id: 's1', title: 'T', description: '', cover_asset_id: 'm', text_language_id: 5, translation_language_ids: [7, 2], level_tag_id: null, is_learnable: false, is_completed: false, status: 'published', first_published_at: 'p', tag_ids: ['t'] },
        chapters: [{ id: 'c1', position: 1, title: 'One', status: 'draft', first_published_at: null, word_count: 3, updated_at: 'u' }],
      },
      error: null,
    })
    const story = await getEditorStory(client, 's1')
    expect(story.draft).toMatchObject({ id: 's1', coverAssetId: 'm', tagIds: ['t'], translationLanguageIds: [7, 2] })
    expect(story.status).toBe('published')
    expect(story.illustrationKey).toBeNull()
    expect(story.chapters).toEqual([{ id: 'c1', position: 1, title: 'One', status: 'draft', firstPublishedAt: null, wordCount: 3, updatedAt: 'u' }])
  })

  it('sends the draft as parameters', async () => {
    const client = clientReturning({ data: 'new-id', error: null })
    const id = await saveStory(client, { id: null, title: 'T', description: 'D', coverAssetId: null, textLanguageId: 5, translationLanguageIds: [7, 2], levelTagId: 'l', isLearnable: true, isCompleted: false, tagIds: ['t'] })
    expect(id).toBe('new-id')
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_save_story', {
      p_id: null, p_title: 'T', p_description: 'D', p_cover_asset_id: null, p_text_language_id: 5, p_translation_language_ids: [7, 2],
      p_level_tag_id: 'l', p_is_learnable: true, p_is_completed: false, p_tag_ids: ['t'],
    })
  })

  it('reads chapter blocks with every language and saves them back in the same shape (STY-81, STY-82)', async () => {
    const client = clientReturning({
      data: {
        chapter: { id: 'c1', story_id: 's1', position: 1, title: 'One', status: 'draft', first_published_at: null, word_count: 1, updated_at: 'u' },
        is_learnable: true,
        translation_languages: [{ id: 900, code: 'vi', name: 'Tiếng Việt' }, { id: 901, code: 'en', name: 'English' }],
        blocks: [
          {
            id: 'b1', kind: 'text', text: 'Hi', marks: [{ type: 'bold', start: 0, length: 2 }], asset_id: null, caption: null, translations: { 900: 'Chào', 901: 'Hello' },
            terms: [{ id: 't1', start: 0, length: 2, meanings: { 900: 'chào', 901: 'hi' }, transcription: null, part_of_speech_id: 3, lemma: null, note: 'n', needs_review: false }],
            deck_terms: [{ id: 'm1', start: 0, length: 2, meanings: { 901: 'hi' }, transcription: null, is_disabled: false }],
          },
          { id: 'b2', kind: 'image', text: null, marks: [], asset_id: 'm', caption: null, translations: {} },
        ],
      },
      error: null,
    })
    const content = await getEditorChapter(client, 'c1')
    expect(content.chapter.storyId).toBe('s1')
    expect(content.isLearnable).toBe(true)
    expect(content.translationLanguages).toEqual([{ id: 900, code: 'vi', name: 'Tiếng Việt' }, { id: 901, code: 'en', name: 'English' }])
    expect(content.translationsOf).toEqual({ b1: { 900: 'Chào', 901: 'Hello' } })
    expect(content.termsOf).toEqual({ b1: [{ id: 't1', start: 0, length: 2, meanings: { 900: 'chào', 901: 'hi' }, transcription: '', partOfSpeechId: 3, lemma: '', note: 'n', needsReview: false }] })
    expect(content.deckMatchesOf).toEqual({ b1: [{ id: 'm1', start: 0, length: 2, meanings: { 901: 'hi' }, transcription: null, isDisabled: false }] })
    expect(content.blocks).toEqual([
      { id: 'b1', kind: 'text', text: 'Hi', marks: [{ type: 'bold', start: 0, length: 2 }] },
      { id: 'b2', kind: 'image', assetId: 'm', caption: null },
    ])
    const save = clientReturning({ data: { blocks: 2, words: 1 }, error: null })
    await saveChapterContent(save, 'c1', toEditorBlocks(content.blocks, content.termsOf, content.translationsOf))
    expect(save.rpc).toHaveBeenCalledWith('fc_stories_save_chapter_content', {
      p_chapter_id: 'c1',
      p_blocks: [
        {
          id: 'b1', kind: 'text', text: 'Hi', marks: [{ type: 'bold', start: 0, length: 2 }], translations: { 900: 'Chào', 901: 'Hello' },
          terms: [{ id: 't1', start: 0, length: 2, meanings: { 900: 'chào', 901: 'hi' }, transcription: null, part_of_speech_id: 3, lemma: null, note: 'n', needs_review: false }],
        },
        { id: 'b2', kind: 'image', asset_id: 'm', caption: null },
      ],
    })
  })

  it('reports a first publish and throws refusals', async () => {
    await expect(setChapterStatus(clientReturning({ data: true, error: null }), 'c1', 'published')).resolves.toBe(true)
    const refusal = { code: '23514' }
    await expect(setChapterStatus(clientReturning({ data: null, error: refusal }), 'c1', 'published')).rejects.toBe(refusal)
  })
})

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { addComment, countChapterComments, deleteComment, editComment, listComments, reportComment, toggleCommentLike } from './story-comment-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const record = {
  id: 'k1', parent_id: null, paragraph_id: 'p1', status: 'visible', body: 'Hay', hidden_reason: null, is_own: false, is_edited: true,
  author_deleted: false, author_name: 'Lan', author_avatar_asset_id: 'av1', has_reported: false, like_count: 4, is_liked: true, created_at: 't1',
  replies: [{ id: 'k2', parent_id: 'k1', paragraph_id: 'p1', status: 'auto_hidden', body: 'Ừ', hidden_reason: null, is_own: true, is_edited: false, author_deleted: true, author_name: null, author_avatar_asset_id: null, has_reported: false, like_count: 1, is_liked: false, created_at: 't2' }],
}

describe('story comment calls (stories.md ST11, §4.4)', () => {
  it('reads a page of a thread with replies, likes, total count, and popular sort cursor', async () => {
    const client = clientReturning({ data: { items: [record], has_more: true, total_count: 12 }, error: null })
    const page = await listComments(client, { storyId: 's1', chapterId: 'c1', paragraphId: 'p1' }, { before: 't9', beforeLikes: 3, beforeId: 'k0' }, 'popular')
    expect(client.rpc).toHaveBeenCalledWith('fc_stories_list_comments', {
      p_story_id: 's1',
      p_chapter_id: 'c1',
      p_paragraph_id: 'p1',
      p_sort: 'popular',
      p_before: 't9',
      p_before_likes: 3,
      p_before_id: 'k0',
    })
    expect(page.hasMore).toBe(true)
    expect(page.totalCount).toBe(12)
    expect(page.items[0]).toMatchObject({ id: 'k1', isEdited: true, authorName: 'Lan', authorAvatarAssetId: 'av1', likeCount: 4, isLiked: true })
    expect(page.items[0]?.replies[0]).toMatchObject({ id: 'k2', parentId: 'k1', status: 'auto_hidden', isOwn: true, isAuthorDeleted: true, likeCount: 1, isLiked: false, replies: [] })
  })

  it('counts by paragraph, the whole-chapter thread under "chapter"', async () => {
    const client = clientReturning({ data: [{ paragraph_id: 'p1', comment_count: 3 }, { paragraph_id: null, comment_count: '2' }], error: null })
    expect(await countChapterComments(client, 'c1')).toEqual({ p1: 3, chapter: 2 })
  })

  it('posts, edits, deletes, reports, and toggles likes with the server names', async () => {
    const client = clientReturning({ data: record, error: null })
    await addComment(client, { id: 'n1', storyId: 's1', chapterId: null, paragraphId: null, parentId: 'k1', body: 'Ừ' })
    expect(client.rpc).toHaveBeenLastCalledWith('fc_stories_add_comment', { p_id: 'n1', p_story_id: 's1', p_chapter_id: null, p_paragraph_id: null, p_parent_id: 'k1', p_body: 'Ừ' })
    await editComment(client, 'k1', 'Mới')
    expect(client.rpc).toHaveBeenLastCalledWith('fc_stories_edit_comment', { p_id: 'k1', p_body: 'Mới' })
    await deleteComment(client, 'k1')
    expect(client.rpc).toHaveBeenLastCalledWith('fc_stories_delete_comment', { p_id: 'k1' })
    await reportComment(client, 'k1', 'other', 'Lạc đề')
    expect(client.rpc).toHaveBeenLastCalledWith('fc_stories_report_comment', { p_id: 'k1', p_reason: 'other', p_note: 'Lạc đề' })
    const likeClient = clientReturning({ data: { like_count: 5, is_liked: true }, error: null })
    expect(await toggleCommentLike(likeClient, 'k1')).toEqual({ likeCount: 5, isLiked: true })
    expect(likeClient.rpc).toHaveBeenLastCalledWith('fc_stories_toggle_comment_like', { p_comment_id: 'k1' })
  })

  it('throws the server refusal with its code', async () => {
    const client = clientReturning({ data: null, error: { code: 'SC002', message: 'too many comments' } })
    await expect(addComment(client, { id: 'n1', storyId: 's1', chapterId: 'c1', paragraphId: 'p1', parentId: null, body: 'x' })).rejects.toMatchObject({ code: 'SC002' })
  })
})

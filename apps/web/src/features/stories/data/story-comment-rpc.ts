import type { SupabaseClient } from '@supabase/supabase-js'

import type { CommentCursor, CommentPage, CommentSort, CommentStatus, CommentTarget, ReportReason, StoryComment } from '../domain/story-comments'

interface CommentRecord {
  id: string
  parent_id: string | null
  paragraph_id: string | null
  status: CommentStatus
  body: string | null
  hidden_reason: string | null
  is_own: boolean
  is_edited: boolean
  author_deleted: boolean
  author_name: string | null
  author_avatar_asset_id: string | null
  has_reported: boolean
  like_count?: number
  is_liked?: boolean
  created_at: string
  replies?: CommentRecord[]
}

function toComment(record: CommentRecord): StoryComment {
  return {
    id: record.id,
    parentId: record.parent_id,
    paragraphId: record.paragraph_id,
    status: record.status,
    body: record.body,
    hiddenReason: record.hidden_reason,
    isOwn: record.is_own,
    isEdited: record.is_edited,
    isAuthorDeleted: record.author_deleted,
    authorName: record.author_name,
    authorAvatarAssetId: record.author_avatar_asset_id,
    hasReported: record.has_reported,
    likeCount: Number(record.like_count ?? 0),
    isLiked: record.is_liked === true,
    createdAt: record.created_at,
    replies: (record.replies ?? []).map(toComment),
  }
}

export async function listComments(
  client: SupabaseClient,
  target: CommentTarget,
  cursor: CommentCursor | null,
  sort: CommentSort = 'newest',
): Promise<CommentPage> {
  const { data, error } = await client.rpc('fc_stories_list_comments', {
    p_story_id: target.storyId,
    p_chapter_id: target.chapterId,
    p_paragraph_id: target.paragraphId,
    p_sort: sort,
    p_before: cursor?.before ?? null,
    p_before_likes: cursor?.beforeLikes ?? null,
    p_before_id: cursor?.beforeId ?? null,
  })
  if (error) throw error
  const page = data as { items?: CommentRecord[]; has_more?: boolean; total_count?: number } | null
  const items = (page?.items ?? []).map(toComment)
  return { items, hasMore: page?.has_more === true, totalCount: Number(page?.total_count ?? items.length) }
}

export async function countChapterComments(client: SupabaseClient, chapterId: string): Promise<Record<string, number>> {
  const { data, error } = await client.rpc('fc_stories_count_chapter_comments', { p_chapter_id: chapterId })
  if (error) throw error
  const counts: Record<string, number> = {}
  for (const row of (data as { paragraph_id: string | null; comment_count: number }[] | null) ?? []) {
    counts[row.paragraph_id ?? CHAPTER_THREAD] = Number(row.comment_count)
  }
  return counts
}

export const CHAPTER_THREAD = 'chapter'

export async function addComment(client: SupabaseClient, input: CommentTarget & { id: string; parentId: string | null; body: string }): Promise<StoryComment> {
  const { data, error } = await client.rpc('fc_stories_add_comment', {
    p_id: input.id,
    p_story_id: input.storyId,
    p_chapter_id: input.chapterId,
    p_paragraph_id: input.paragraphId,
    p_parent_id: input.parentId,
    p_body: input.body,
  })
  if (error) throw error
  return toComment(data as CommentRecord)
}

export async function editComment(client: SupabaseClient, id: string, body: string): Promise<StoryComment> {
  const { data, error } = await client.rpc('fc_stories_edit_comment', { p_id: id, p_body: body })
  if (error) throw error
  return toComment(data as CommentRecord)
}

export async function deleteComment(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('fc_stories_delete_comment', { p_id: id })
  if (error) throw error
}

export async function reportComment(client: SupabaseClient, id: string, reason: ReportReason, note: string | null): Promise<void> {
  const { error } = await client.rpc('fc_stories_report_comment', { p_id: id, p_reason: reason, p_note: note })
  if (error) throw error
}

export async function toggleCommentLike(client: SupabaseClient, id: string): Promise<{ likeCount: number; isLiked: boolean }> {
  const { data, error } = await client.rpc('fc_stories_toggle_comment_like', { p_comment_id: id })
  if (error) throw error
  const result = data as { like_count?: number; is_liked?: boolean } | null
  return { likeCount: Number(result?.like_count ?? 0), isLiked: result?.is_liked === true }
}

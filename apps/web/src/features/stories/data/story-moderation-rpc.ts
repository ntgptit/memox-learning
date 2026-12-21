import type { SupabaseClient } from '@supabase/supabase-js'

import type { ReportReason } from '../domain/story-comments'
import type { ModerationAction, ReportedComment } from '../domain/story-moderation'

interface ReportedRecord {
  id: string
  body: string
  status: ReportedComment['status']
  paragraph_id: string | null
  created_at: string
  story_id: string
  story_title: string
  chapter_id: string | null
  chapter_position: number | null
  chapter_title: string | null
  author_id: string | null
  author_name: string | null
  author_banned_until: string | null
  report_count: number
  reasons: Partial<Record<ReportReason, number>> | null
  notes: string[] | null
  last_reported_at: string
}

function toReported(record: ReportedRecord): ReportedComment {
  return {
    id: record.id,
    body: record.body,
    status: record.status,
    paragraphId: record.paragraph_id,
    createdAt: record.created_at,
    storyId: record.story_id,
    storyTitle: record.story_title,
    chapterId: record.chapter_id,
    chapterPosition: record.chapter_position === null ? null : Number(record.chapter_position),
    chapterTitle: record.chapter_title,
    authorId: record.author_id,
    authorName: record.author_name,
    authorBannedUntil: record.author_banned_until === 'infinity' ? 'forever' : record.author_banned_until,
    reportCount: Number(record.report_count),
    reasons: record.reasons ?? {},
    notes: record.notes ?? [],
    lastReportedAt: record.last_reported_at,
  }
}

export async function listReportedComments(client: SupabaseClient): Promise<ReportedComment[]> {
  const { data, error } = await client.rpc('fc_stories_list_comment_reports', {})
  if (error) throw error
  return ((data as ReportedRecord[] | null) ?? []).map(toReported)
}

export async function moderateComment(client: SupabaseClient, id: string, action: ModerationAction, reason: string | null): Promise<void> {
  const { error } = await client.rpc('fc_stories_moderate_comment', { p_id: id, p_action: action, p_reason: reason })
  if (error) throw error
}

export async function banCommenter(client: SupabaseClient, userId: string, until: string | null, reason: string | null): Promise<void> {
  const { error } = await client.rpc('fc_stories_ban_commenter', { p_user_id: userId, p_until: until, p_reason: reason })
  if (error) throw error
}

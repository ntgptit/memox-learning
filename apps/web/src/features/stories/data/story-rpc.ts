import type { SupabaseClient } from '@supabase/supabase-js'

import type { ParagraphRow } from '../domain/story-blocks'

export async function fetchChapterParagraphs(client: SupabaseClient, chapterId: string, languageId: number | null): Promise<ParagraphRow[]> {
  const { data, error } = await client.rpc('fc_stories_get_chapter', { p_id: chapterId, p_language_id: languageId })
  if (error) throw error
  const paragraphs = (data as { paragraphs?: unknown } | null)?.paragraphs
  return Array.isArray(paragraphs) ? (paragraphs as ParagraphRow[]) : []
}

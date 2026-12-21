import type { SupabaseClient } from '@supabase/supabase-js'

import { illustrationKeyField } from '@/shared/lib/illustration-key-schema'
import { tableOffset, type TablePage, type TableState } from '@/shared/lib/table-state'

import { blockFromRow, type StoryBlock } from '../domain/story-blocks'
import { blocksToPayload, type StoryStatus } from '../domain/story-editing'
import type { EditorBlock } from '../domain/story-editor-blocks'
import type { EditorLanguage } from '../domain/story-languages'
import type { DeckMatch, EditorTerm } from '../domain/story-glossary'
import { deckMatchesOf, storyDecksOf, type StoryDecks } from './story-deck-rpc'

export interface StoryDraft {
  id: string | null
  title: string
  description: string
  coverAssetId: string | null
  textLanguageId: number
  translationLanguageIds: number[]
  levelTagId: string | null
  isLearnable: boolean
  isCompleted: boolean
  tagIds: string[]
}

export interface EditorStoryRow {
  id: string
  title: string
  status: StoryStatus
  isLearnable: boolean
  isCompleted: boolean
  textLanguageId: number
  coverAssetId: string | null
  illustrationKey: number | null
  updatedAt: string
  chapterCount: number
  publishedChapterCount: number
}

export interface EditorChapter {
  id: string
  position: number
  title: string
  status: StoryStatus
  firstPublishedAt: string | null
  wordCount: number
  updatedAt: string
}

export interface EditorStory {
  draft: StoryDraft & { id: string }
  illustrationKey: number | null
  status: StoryStatus
  firstPublishedAt: string | null
  chapters: EditorChapter[]
  decks: StoryDecks
}

interface StoryListRecord {
  id: string
  title: string
  status: StoryStatus
  is_learnable: boolean
  is_completed: boolean
  text_language_id: number
  cover_asset_id: string | null
  illustration_key?: unknown
  updated_at: string
  chapter_count: number
  published_chapter_count: number
}

interface ChapterRecord {
  id: string
  position: number
  title: string
  status: StoryStatus
  first_published_at: string | null
  word_count: number
  updated_at: string
}

interface StoryRecord {
  id: string
  title: string
  description: string
  cover_asset_id: string | null
  illustration_key?: unknown
  text_language_id: number
  translation_language_ids: number[] | null
  level_tag_id: string | null
  is_learnable: boolean
  is_completed: boolean
  status: StoryStatus
  first_published_at: string | null
  tag_ids: string[]
}

export interface StoryListQuery {
  search: string
  status: StoryStatus | null
  limit: number
  offset: number
}

export async function listEditorStories(client: SupabaseClient, query: StoryListQuery): Promise<{ total: number; items: EditorStoryRow[] }> {
  const { data, error } = await client.rpc('fc_stories_list_stories_editor', {
    p_search: query.search,
    p_status: query.status,
    p_limit: query.limit,
    p_offset: query.offset,
  })
  if (error) throw error
  const result = data as { total: number; items: StoryListRecord[] }
  return {
    total: Number(result.total),
    items: result.items.map((record) => ({
      id: record.id,
      title: record.title,
      status: record.status,
      isLearnable: record.is_learnable,
      isCompleted: record.is_completed,
      textLanguageId: record.text_language_id,
      coverAssetId: record.cover_asset_id,
      illustrationKey: illustrationKeyField.parse(record.illustration_key),
      updatedAt: record.updated_at,
      chapterCount: Number(record.chapter_count),
      publishedChapterCount: Number(record.published_chapter_count),
    })),
  }
}

function toChapter(record: ChapterRecord): EditorChapter {
  return {
    id: record.id,
    position: record.position,
    title: record.title,
    status: record.status,
    firstPublishedAt: record.first_published_at,
    wordCount: record.word_count,
    updatedAt: record.updated_at,
  }
}

export async function getEditorStory(client: SupabaseClient, storyId: string): Promise<EditorStory> {
  const { data, error } = await client.rpc('fc_stories_get_story_editor', { p_id: storyId })
  if (error) throw error
  const { story, chapters, ...decks } = data as { story: StoryRecord; chapters: ChapterRecord[] } & Parameters<typeof storyDecksOf>[0]
  return {
    draft: {
      id: story.id,
      title: story.title,
      description: story.description,
      coverAssetId: story.cover_asset_id,
      textLanguageId: story.text_language_id,
      translationLanguageIds: (story.translation_language_ids ?? []).map(Number),
      levelTagId: story.level_tag_id,
      isLearnable: story.is_learnable,
      isCompleted: story.is_completed,
      tagIds: story.tag_ids,
    },
    illustrationKey: illustrationKeyField.parse(story.illustration_key),
    status: story.status,
    firstPublishedAt: story.first_published_at,
    chapters: chapters.map(toChapter),
    decks: storyDecksOf(decks),
  }
}

export async function saveStory(client: SupabaseClient, draft: StoryDraft): Promise<string> {
  const { data, error } = await client.rpc('fc_stories_save_story', {
    p_id: draft.id,
    p_title: draft.title,
    p_description: draft.description,
    p_cover_asset_id: draft.coverAssetId,
    p_text_language_id: draft.textLanguageId,
    p_translation_language_ids: draft.translationLanguageIds,
    p_level_tag_id: draft.levelTagId,
    p_is_learnable: draft.isLearnable,
    p_is_completed: draft.isCompleted,
    p_tag_ids: draft.tagIds,
  })
  if (error) throw error
  return data as string
}

export async function setStoryIllustration(client: SupabaseClient, storyId: string, illustrationKey: number | null): Promise<void> {
  const { error } = await client.rpc('fc_stories_set_story_illustration', { p_story_id: storyId, p_illustration_key: illustrationKey })
  if (error) throw error
}

export async function createStoryWithIllustration(client: SupabaseClient, draft: StoryDraft & { id: null }, illustrationKey: number | null): Promise<{ id: string; illustrationSaved: boolean }> {
  const id = await saveStory(client, draft)
  if (illustrationKey === null) return { id, illustrationSaved: true }
  try {
    await setStoryIllustration(client, id, illustrationKey)
    return { id, illustrationSaved: true }
  } catch {
    return { id, illustrationSaved: false }
  }
}

export async function setStoryStatus(client: SupabaseClient, storyId: string, status: StoryStatus): Promise<void> {
  const { error } = await client.rpc('fc_stories_set_story_status', { p_id: storyId, p_status: status })
  if (error) throw error
}

export async function deleteStory(client: SupabaseClient, storyId: string): Promise<void> {
  const { error } = await client.rpc('fc_stories_delete_story', { p_id: storyId })
  if (error) throw error
}

export async function saveChapter(client: SupabaseClient, storyId: string, chapterId: string | null, title: string): Promise<string> {
  const { data, error } = await client.rpc('fc_stories_save_chapter', { p_id: chapterId, p_story_id: storyId, p_title: title })
  if (error) throw error
  return data as string
}

export async function moveChapter(client: SupabaseClient, chapterId: string, position: number): Promise<void> {
  const { error } = await client.rpc('fc_stories_move_chapter', { p_id: chapterId, p_position: position })
  if (error) throw error
}

export async function setChapterStatus(client: SupabaseClient, chapterId: string, status: StoryStatus): Promise<boolean> {
  const { data, error } = await client.rpc('fc_stories_set_chapter_status', { p_id: chapterId, p_status: status })
  if (error) throw error
  return data === true
}

export async function publishDraftChapters(client: SupabaseClient, storyId: string): Promise<{ published: number; skipped: number }> {
  const { data, error } = await client.rpc('fc_stories_publish_draft_chapters', { p_story_id: storyId })
  if (error) throw error
  const counts = data as { published: number | string; skipped: number | string }
  return { published: Number(counts.published), skipped: Number(counts.skipped) }
}

export async function deleteChapter(client: SupabaseClient, chapterId: string): Promise<void> {
  const { error } = await client.rpc('fc_stories_delete_chapter', { p_id: chapterId })
  if (error) throw error
}

export interface EditorChapterContent {
  chapter: EditorChapter & { storyId: string }
  isLearnable: boolean
  blocks: StoryBlock[]
  translationLanguages: EditorLanguage[]
  translationsOf: Record<string, Record<string, string>>
  termsOf: Record<string, EditorTerm[]>
  deckMatchesOf: Record<string, DeckMatch[]>
}

interface EditorBlockRecord {
  id: string
  kind: string
  text: string | null
  marks: unknown
  asset_id: string | null
  caption: string | null
  translations?: Record<string, string> | null
  terms?: EditorTermRecord[]
  deck_terms?: Parameters<typeof deckMatchesOf>[0]
}

interface EditorTermRecord {
  id: string
  start: number
  length: number
  meanings: Record<string, string> | null
  transcription: string | null
  part_of_speech_id: number | null
  lemma: string | null
  note: string | null
  needs_review: boolean
}

function toEditorTerm(record: EditorTermRecord): EditorTerm {
  return {
    id: record.id,
    start: record.start,
    length: record.length,
    meanings: record.meanings ?? {},
    transcription: record.transcription ?? '',
    partOfSpeechId: record.part_of_speech_id,
    lemma: record.lemma ?? '',
    note: record.note ?? '',
    needsReview: record.needs_review,
  }
}

export async function getEditorChapter(client: SupabaseClient, chapterId: string): Promise<EditorChapterContent> {
  const { data, error } = await client.rpc('fc_stories_get_chapter_editor', { p_id: chapterId })
  if (error) throw error
  const { chapter, blocks, is_learnable, translation_languages } = data as {
    chapter: ChapterRecord & { story_id: string }
    is_learnable?: boolean
    translation_languages?: { id: number; code: string; name: string }[]
    blocks: EditorBlockRecord[]
  }
  const parsed: StoryBlock[] = []
  const translationsOf: Record<string, Record<string, string>> = {}
  const termsOf: Record<string, EditorTerm[]> = {}
  const matchesOf: Record<string, DeckMatch[]> = {}
  for (const [index, record] of blocks.entries()) {
    if (record.translations !== undefined && record.translations !== null && Object.keys(record.translations).length > 0) translationsOf[record.id] = { ...record.translations }
    if (record.terms !== undefined && record.terms.length > 0) termsOf[record.id] = record.terms.map(toEditorTerm)
    if (record.deck_terms !== undefined && record.deck_terms.length > 0) matchesOf[record.id] = deckMatchesOf(record.deck_terms)
    const body = record.text === null ? null : { text: record.text, marks: record.marks }
    const block = blockFromRow({ id: record.id, chapter_id: chapter.id, position: index + 1, kind: record.kind, body, asset_id: record.asset_id, caption: record.caption, translation: null })
    if (block !== null) parsed.push(block)
  }
  const translationLanguages = (translation_languages ?? []).map((language) => ({ id: Number(language.id), code: language.code, name: language.name }))
  return { chapter: { ...toChapter(chapter), storyId: chapter.story_id }, isLearnable: is_learnable === true, blocks: parsed, translationLanguages, translationsOf, termsOf, deckMatchesOf: matchesOf }
}

export async function saveChapterContent(client: SupabaseClient, chapterId: string, blocks: readonly EditorBlock[]): Promise<{ blocks: number; words: number }> {
  const { data, error } = await client.rpc('fc_stories_save_chapter_content', { p_chapter_id: chapterId, p_blocks: blocksToPayload(blocks) })
  if (error) throw error
  return data as { blocks: number; words: number }
}

export async function listEditorStoriesPage(client: SupabaseClient, state: TableState): Promise<TablePage<EditorStoryRow>> {
  const status = state.filters.status
  const page = await listEditorStories(client, {
    search: state.search,
    status: status === 'draft' || status === 'published' || status === 'hidden' ? status : null,
    limit: state.size,
    offset: tableOffset(state),
  })
  return { rows: page.items, total: page.total }
}

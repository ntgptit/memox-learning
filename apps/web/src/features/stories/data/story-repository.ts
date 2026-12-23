import { execute, queryAll, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { ParagraphRow } from '../domain/story-blocks'
import type { TranslationLanguage } from '../domain/story-languages'
import { toStorySummary, type StorySummary } from '../domain/story-catalogue'
import { isStartPlace, mergePositions, parseReadChapterIds, resetChapter, START_POSITION, type ChapterPlace, type ChapterPlaces, type ReadingPosition } from '../domain/reading-position'
import {
  insertChapterProgress,
  insertStoryChapterReset,
  insertStoryLibraryEntry,
  insertStoryProgress,
  selectChapterParagraphs,
  selectChapterProgress,
  selectChapterTerms,
  selectLibraryStoryIds,
  selectReadingStoryIds,
  selectStory,
  selectStoryCatalogue,
  selectStoryChapterProgress,
  selectStoryChapters,
  selectStoryLanguages,
  selectStoryLibraryEntry,
  selectStoryProgress,
  selectStoryTags,
  selectStoryTranslationLanguages,
  updateChapterProgress,
  updateStoryLibraryEntry,
  updateStoryProgress,
  type ChapterProgressRow,
  type StoryChapterRow,
  type StoryProgressRow,
} from './statements'

type Reader = Pick<SqlExecutor, 'getAll' | 'getOptional'>
type Writer = Pick<SqlExecutor, 'getOptional' | 'execute'>

export const STORY_TABLES = ['stories', 'story_tags', 'story_translation_languages', 'story_chapters', 'user_story_library', 'user_story_progress', 'user_chapter_progress'] as const

export const CHAPTER_TABLES = ['story_paragraphs', 'story_paragraph_translations', 'story_glossary_terms'] as const

export interface StoryCatalogue {
  stories: StorySummary[]
  readingIds: string[]
}

export const READING_ROW_SIZE = 10

export async function readCatalogue(database: Reader): Promise<StoryCatalogue> {
  const [rows, reading] = await Promise.all([queryAll(database, selectStoryCatalogue, []), queryAll(database, selectReadingStoryIds, [READING_ROW_SIZE])])
  return { stories: rows.map(toStorySummary), readingIds: reading.map((row) => row.story_id) }
}

export interface StoryChapter {
  id: string
  position: number
  title: string
  wordCount: number
  firstPublishedAt: string | null
}

export interface StoryDetail {
  story: StorySummary
  chapters: StoryChapter[]
  position: ReadingPosition
  chapterPlaces: ChapterPlaces
  translationLanguages: TranslationLanguage[]
}

function toPosition(row: StoryProgressRow): ReadingPosition {
  return {
    chapterId: row.chapter_id,
    paragraphId: row.paragraph_id,
    charOffset: row.char_offset ?? 0,
    paragraphPosition: row.paragraph_position,
    ratio: row.ratio,
    readChapterIds: parseReadChapterIds(row.read_chapter_ids),
    readAt: row.read_at,
  }
}

function toChapterPlace(row: ChapterProgressRow): ChapterPlace {
  return { paragraphId: row.paragraph_id, charOffset: row.char_offset ?? 0, paragraphPosition: row.paragraph_position, ratio: row.ratio, readAt: row.read_at }
}

function newestPlaces(rows: readonly ChapterProgressRow[]): Record<string, ChapterPlace> {
  const places: Record<string, ChapterPlace> = {}
  for (const row of rows) {
    if (places[row.chapter_id] === undefined) places[row.chapter_id] = toChapterPlace(row)
  }
  return Object.fromEntries(Object.entries(places).filter(([, place]) => !isStartPlace(place)))
}

function toChapter(row: StoryChapterRow): StoryChapter {
  return { id: row.id, position: row.position, title: row.title, wordCount: row.word_count, firstPublishedAt: row.first_published_at }
}

export async function readStory(database: Reader, storyId: string): Promise<StoryDetail | null> {
  const [row, chapters, progress, places, translationLanguages] = await Promise.all([
    queryOptional(database, selectStory, [storyId]),
    queryAll(database, selectStoryChapters, [storyId]),
    queryAll(database, selectStoryProgress, [storyId]),
    queryAll(database, selectStoryChapterProgress, [storyId]),
    queryAll(database, selectStoryTranslationLanguages, [storyId]),
  ])
  if (row === null) return null
  const position = progress.map(toPosition).reduce(mergePositions, START_POSITION)
  return { story: toStorySummary(row), chapters: chapters.map(toChapter), position, chapterPlaces: newestPlaces(places), translationLanguages }
}

export async function readLocalParagraphs(database: Reader, chapterId: string, languageId: number | null): Promise<ParagraphRow[]> {
  const [paragraphs, terms] = await Promise.all([
    queryAll(database, selectChapterParagraphs, [chapterId, languageId]),
    queryAll(database, selectChapterTerms, [chapterId, languageId]),
  ])
  const termsOf = new Map<string, unknown[]>()
  for (const term of terms) {
    const list = termsOf.get(term.paragraph_id) ?? []
    list.push(term)
    termsOf.set(term.paragraph_id, list)
  }
  return paragraphs.map((row) => ({ ...row, terms: termsOf.get(row.id) ?? [] }))
}

export async function readLibraryStoryIds(database: Reader): Promise<string[]> {
  const rows = await queryAll(database, selectLibraryStoryIds, [])
  return rows.map((row) => row.story_id)
}

export async function addToLibrary(database: Writer, userId: string, storyId: string, now: string = new Date().toISOString()): Promise<void> {
  const entry = await queryOptional(database, selectStoryLibraryEntry, [storyId])
  if (entry === null) {
    await execute(database, insertStoryLibraryEntry, [newId(), userId, storyId, now])
    return
  }
  if (entry.deleted_at === null) return
  await execute(database, updateStoryLibraryEntry, [entry.id, null, now])
}

export async function removeFromLibrary(database: Writer, storyId: string, now: string = new Date().toISOString()): Promise<void> {
  const entry = await queryOptional(database, selectStoryLibraryEntry, [storyId])
  if (entry === null || entry.deleted_at !== null) return
  await execute(database, updateStoryLibraryEntry, [entry.id, now, now])
}

export async function savePosition(database: Writer, userId: string, storyId: string, position: ReadingPosition, now: string = new Date().toISOString()): Promise<void> {
  const readIds = JSON.stringify(position.readChapterIds)
  const readAt = position.readAt ?? now
  if (position.chapterId !== null) await saveChapterPlace(database, userId, storyId, position.chapterId, position, readAt, now)
  const existing = await queryOptional(database, selectStoryProgress, [storyId])
  if (existing === null) {
    await execute(database, insertStoryProgress, [newId(), userId, storyId, position.chapterId, position.paragraphId, position.charOffset, position.paragraphPosition, position.ratio, readIds, readAt, now])
    return
  }
  await execute(database, updateStoryProgress, [existing.id, position.chapterId, position.paragraphId, position.charOffset, position.paragraphPosition, position.ratio, readIds, readAt, now])
}

async function saveChapterPlace(database: Writer, userId: string, storyId: string, chapterId: string, place: ChapterPlace, readAt: string, now: string): Promise<void> {
  const existing = await queryOptional(database, selectChapterProgress, [chapterId])
  if (existing === null) {
    await execute(database, insertChapterProgress, [newId(), userId, storyId, chapterId, place.paragraphId, place.charOffset, place.paragraphPosition, place.ratio, readAt, now])
    return
  }
  await execute(database, updateChapterProgress, [existing.id, place.paragraphId, place.charOffset, place.paragraphPosition, place.ratio, readAt, now])
}

export async function resetChapterProgress(database: Reader & Writer, storyId: string, chapterId: string, at: string = new Date().toISOString()): Promise<void> {
  const places = await queryAll(database, selectStoryChapterProgress, [storyId])
  const progress = await queryAll(database, selectStoryProgress, [storyId])
  await execute(database, insertStoryChapterReset, [newId(), chapterId, at])
  for (const row of places) {
    if (row.chapter_id === chapterId) await execute(database, updateChapterProgress, [row.id, null, 0, null, 0, at, at])
  }
  for (const row of progress) {
    const next = resetChapter(toPosition(row), chapterId, at)
    await execute(database, updateStoryProgress, [row.id, next.chapterId, next.paragraphId, next.charOffset, next.paragraphPosition, next.ratio, JSON.stringify(next.readChapterIds), next.readAt ?? at, at])
  }
}

export const STORY_FACET_TABLES = ['stories', 'story_tags', 'story_translation_languages', 'languages', 'content_tags'] as const

export interface StoryLanguage {
  id: number
  code: string
  name: string
}

export interface StoryTag {
  id: string
  kind: string
  name: string
}

export interface StoryFacets {
  languages: StoryLanguage[]
  allLanguages: StoryLanguage[]
  levels: StoryTag[]
  tags: StoryTag[]
}

export async function readStoryFacets(database: Reader): Promise<StoryFacets> {
  const [rows, tags] = await Promise.all([queryAll(database, selectStoryLanguages, []), queryAll(database, selectStoryTags, [])])
  const languages: StoryLanguage[] = []
  const allLanguages: StoryLanguage[] = []
  for (const row of rows) {
    const language = { id: row.id, code: row.code, name: row.name }
    if (row.is_text === 1) languages.push(language)
    allLanguages.push(language)
  }
  return { languages, allLanguages, levels: tags.filter((tag) => tag.kind === 'level'), tags: tags.filter((tag) => tag.kind !== 'level') }
}

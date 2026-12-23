import { defineStatement } from '@/infrastructure/powersync/sql-statement'

import type { StoryCatalogueRow } from '../domain/story-catalogue'
import type { ParagraphRow } from '../domain/story-blocks'
import type { ContinueReadingRow } from '../domain/continue-reading'
import type { TranslationLanguage } from '../domain/story-languages'
import insertChapterLikeSql from './sql/insert-chapter-like.sql?raw'
import insertChapterProgressSql from './sql/insert-chapter-progress.sql?raw'
import insertStoryChapterResetSql from './sql/insert-story-chapter-reset.sql?raw'
import insertStoryLibraryEntrySql from './sql/insert-story-library-entry.sql?raw'
import insertStoryProgressSql from './sql/insert-story-progress.sql?raw'
import selectChapterLikeSql from './sql/select-chapter-like.sql?raw'
import selectChapterProgressSql from './sql/select-chapter-progress.sql?raw'
import selectContinueReadingSql from './sql/select-continue-reading.sql?raw'
import selectChapterParagraphsSql from './sql/select-chapter-paragraphs.sql?raw'
import selectChapterTermsSql from './sql/select-chapter-terms.sql?raw'
import selectLibraryStoryIdsSql from './sql/select-library-story-ids.sql?raw'
import selectReadingStoryIdsSql from './sql/select-reading-story-ids.sql?raw'
import selectStoryCatalogueSql from './sql/select-story-catalogue.sql?raw'
import selectStoryChapterProgressSql from './sql/select-story-chapter-progress.sql?raw'
import selectStoryChaptersSql from './sql/select-story-chapters.sql?raw'
import selectStoryLanguagesSql from './sql/select-story-languages.sql?raw'
import selectStoryLibraryEntrySql from './sql/select-story-library-entry.sql?raw'
import selectStoryProgressSql from './sql/select-story-progress.sql?raw'
import selectStorySql from './sql/select-story.sql?raw'
import selectStoryTagsSql from './sql/select-story-tags.sql?raw'
import selectStoryTermsSql from './sql/select-story-terms.sql?raw'
import selectStoryTranslationLanguagesSql from './sql/select-story-translation-languages.sql?raw'
import updateChapterLikeSql from './sql/update-chapter-like.sql?raw'
import updateChapterProgressSql from './sql/update-chapter-progress.sql?raw'
import updateStoryLibraryEntrySql from './sql/update-story-library-entry.sql?raw'
import updateStoryProgressSql from './sql/update-story-progress.sql?raw'

export interface StoryChapterRow {
  id: string
  story_id: string
  position: number
  title: string
  word_count: number
  first_published_at: string | null
}

export interface StoryProgressRow {
  id: string
  chapter_id: string | null
  paragraph_id: string | null
  char_offset: number | null
  paragraph_position: number | null
  ratio: number
  read_chapter_ids: string | null
  read_at: string | null
}

export const selectStoryCatalogue = defineStatement<[], StoryCatalogueRow>(selectStoryCatalogueSql)
export const selectStory = defineStatement<[string], StoryCatalogueRow>(selectStorySql)
export const selectStoryChapters = defineStatement<[string], StoryChapterRow>(selectStoryChaptersSql)
export const selectChapterParagraphs = defineStatement<[string, number | null], ParagraphRow>(selectChapterParagraphsSql)
export interface ChapterTermRow {
  id: string
  paragraph_id: string
  start: number
  length: number
  source: string
  card_id: string | null
  meaning: string | null
  transcription: string | null
  part_of_speech: string | null
  lemma: string | null
}
export const selectChapterTerms = defineStatement<[string, number | null], ChapterTermRow>(selectChapterTermsSql)
export interface StoryTermRow {
  id: string
  body: ParagraphRow['body']
  start: number
  length: number
  meaning: string | null
  transcription: string | null
  lemma: string | null
}
export const selectStoryTerms = defineStatement<[string, number | null], StoryTermRow>(selectStoryTermsSql)
export const selectStoryTranslationLanguages = defineStatement<[string], TranslationLanguage>(selectStoryTranslationLanguagesSql)
export const selectStoryLibraryEntry = defineStatement<[string], { id: string; deleted_at: string | null }>(selectStoryLibraryEntrySql)
export const selectLibraryStoryIds = defineStatement<[], { story_id: string }>(selectLibraryStoryIdsSql)
export const insertStoryLibraryEntry = defineStatement<[string, string, string, string]>(insertStoryLibraryEntrySql)
export const updateStoryLibraryEntry = defineStatement<[string, string | null, string]>(updateStoryLibraryEntrySql)
export const selectStoryProgress = defineStatement<[string], StoryProgressRow>(selectStoryProgressSql)
export const insertStoryProgress = defineStatement<[string, string, string, string | null, string | null, number, number | null, number, string, string | null, string]>(insertStoryProgressSql)
export const updateStoryProgress = defineStatement<[string, string | null, string | null, number, number | null, number, string, string | null, string]>(updateStoryProgressSql)
export interface ChapterProgressRow {
  id: string
  chapter_id: string
  paragraph_id: string | null
  char_offset: number | null
  paragraph_position: number | null
  ratio: number
  read_at: string | null
}

export const selectStoryChapterProgress = defineStatement<[string], ChapterProgressRow>(selectStoryChapterProgressSql)
export const selectChapterProgress = defineStatement<[string], { id: string }>(selectChapterProgressSql)
export const insertChapterProgress = defineStatement<[string, string, string, string, string | null, number, number | null, number, string, string]>(insertChapterProgressSql)
export const updateChapterProgress = defineStatement<[string, string | null, number, number | null, number, string, string]>(updateChapterProgressSql)
export const insertStoryChapterReset = defineStatement<[string, string, string]>(insertStoryChapterResetSql)
export const selectContinueReading = defineStatement<[number], ContinueReadingRow>(selectContinueReadingSql)
export const selectReadingStoryIds = defineStatement<[number], { story_id: string }>(selectReadingStoryIdsSql)
export const selectStoryLanguages = defineStatement<[], { id: number; code: string; name: string; is_text: number }>(selectStoryLanguagesSql)
export const selectStoryTags = defineStatement<[], { id: string; kind: string; name: string }>(selectStoryTagsSql)
export const selectChapterLike = defineStatement<[string], { id: string; deleted_at: string | null }>(selectChapterLikeSql)
export const insertChapterLike = defineStatement<[string, string, string, string, string]>(insertChapterLikeSql)
export const updateChapterLike = defineStatement<[string, string | null, string]>(updateChapterLikeSql)

import type { SupabaseClient } from '@supabase/supabase-js'

import { sumBookExerciseStats } from '../domain/ebook-exercise-progress'
import type { EbookBookProgress, EbookChapterBundle, EbookDetailData } from '../domain/ebook-models'
import { computeBookCompletionPct, type StoredEbookAnswerRow } from '../domain/ebook-progress'

import { indexRevisionDocument } from './ebook-exercise-index-cache'
import {
  mapOnlineAnswerStat,
  ONLINE_ANSWER_STAT_SELECT,
  resolveOnlineDetailExerciseStats,
  type OnlineAnswerStatRow,
} from './ebook-exercise-stats-io'

import {
  buildBookSummary,
  indexChapterProgress,
  latestByUpdatedAt,
  mapChapterSummary,
  mapOnlineAnswer,
  mapOnlineAudioTrack,
  mapOnlineChapterProgress,
  mapOnlineRevision,
  mapTranslationLanguage,
  normalizeTranslationMap,
  resolveOnlineResumeEvent,
  type OnlineAnswerRow,
  type OnlineAudioTrackRow,
  type OnlineBookProgressRow,
  type OnlineBookRow,
  type OnlineChapterProgressRow,
  type OnlineChapterRow,
  type OnlineLibraryRow,
  type OnlineRevisionRow,
  type OnlineSeriesRow,
  type OnlineTranslationLangRow,
  type OnlineTranslationRevisionRow,
} from './ebook-online-mappers'
import { readableChapterIdsOf } from '../domain/ebook-resume'
import type { EbookShelfData } from './ebook-repository'
import { assembleOnlineShelf, type OnlineShelfChapterRow } from './ebook-online-shelf'

const NETWORK_ERROR_PATTERN =
  /failed to fetch|networkerror|network request failed|load failed|internet_disconnected|offline|fetch failed|err_network/i

const BOOK_SELECT =
  'id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id'
const CHAPTER_SELECT =
  'id, ebook_id, chapter_number, title, title_translations, page_label_range, published_revision_id, estimated_size_bytes'

export function isNetworkUnavailableError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (error instanceof TypeError) return true
  if (error instanceof Error && NETWORK_ERROR_PATTERN.test(error.message)) return true
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = String((error as { message: unknown }).message)
    if (NETWORK_ERROR_PATTERN.test(message)) return true
  }
  return false
}

export async function fetchOnlineEbookShelf(client: SupabaseClient): Promise<EbookShelfData> {
  const [seriesRes, booksRes, chaptersRes, libraryRes, bookProgressRes, chapterProgressRes, answerStatsRes] = await Promise.all([
    client
      .from('ebook_series')
      .select('id, slug, title, description, language_id, cover_media_id, sort_order')
      .eq('status', 'published')
      .is('deleted_at', null)
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true }),
    client
      .from('ebooks')
      .select(BOOK_SELECT)
      .eq('is_visible', true)
      .eq('access_mode', 'public_authenticated')
      .is('deleted_at', null)
      .order('title', { ascending: true }),
    client.from('ebook_chapters').select('id, ebook_id, published_revision_id').eq('is_visible', true).is('deleted_at', null),
    client.from('user_ebook_library').select('ebook_id, deleted_at'),
    client.from('user_ebook_book_progress').select('ebook_id, chapter_id, page_id, block_id, read_at, updated_at'),
    client.from('user_ebook_chapter_progress').select('ebook_id, chapter_id, completion_pct, read_at, updated_at'),
    client.from('user_ebook_answers').select(ONLINE_ANSWER_STAT_SELECT),
  ])

  for (const res of [seriesRes, booksRes, chaptersRes, libraryRes, bookProgressRes, chapterProgressRes, answerStatsRes]) {
    if (res.error) throw res.error
  }

  return assembleOnlineShelf({
    series: (seriesRes.data ?? []) as OnlineSeriesRow[],
    books: (booksRes.data ?? []) as OnlineBookRow[],
    chapters: (chaptersRes.data ?? []) as OnlineShelfChapterRow[],
    library: (libraryRes.data ?? []) as OnlineLibraryRow[],
    bookProgress: (bookProgressRes.data ?? []) as OnlineBookProgressRow[],
    chapterProgress: (chapterProgressRes.data ?? []) as OnlineChapterProgressRow[],
    answerStats: ((answerStatsRes.data ?? []) as OnlineAnswerStatRow[]).map(mapOnlineAnswerStat),
  })
}

export async function fetchOnlineEbookDetail(
  client: SupabaseClient,
  ebookId: string,
): Promise<EbookDetailData | null> {
  const [booksRes, chaptersRes, langsRes, libraryRes, bookProgressRes, chapterProgressRes, answerStatsRes] = await Promise.all([
    client
      .from('ebooks')
      .select(BOOK_SELECT)
      .eq('id', ebookId)
      .eq('is_visible', true)
      .eq('access_mode', 'public_authenticated')
      .is('deleted_at', null),
    client
      .from('ebook_chapters')
      .select(CHAPTER_SELECT)
      .eq('ebook_id', ebookId)
      .eq('is_visible', true)
      .is('deleted_at', null)
      .order('chapter_number', { ascending: true })
      .order('title', { ascending: true }),
    client
      .from('ebook_translation_languages')
      .select('language_id, position, languages(code, name)')
      .eq('ebook_id', ebookId)
      .eq('is_visible', true)
      .order('position', { ascending: true }),
    client.from('user_ebook_library').select('ebook_id, deleted_at').eq('ebook_id', ebookId),
    client
      .from('user_ebook_book_progress')
      .select('ebook_id, chapter_id, page_id, block_id, read_at, updated_at')
      .eq('ebook_id', ebookId),
    client
      .from('user_ebook_chapter_progress')
      .select('ebook_id, chapter_id, completion_pct, read_at, updated_at')
      .eq('ebook_id', ebookId),
    client.from('user_ebook_answers').select(ONLINE_ANSWER_STAT_SELECT).eq('ebook_id', ebookId),
  ])

  for (const res of [booksRes, chaptersRes, langsRes, libraryRes, bookProgressRes, chapterProgressRes, answerStatsRes]) {
    if (res.error) throw res.error
  }

  const bookRow = ((booksRes.data ?? []) as OnlineBookRow[]).find((row) => row.id === ebookId) ?? null
  if (bookRow === null) return null

  const chapterRows = (chaptersRes.data ?? []) as OnlineChapterRow[]
  const [seriesRes, statsByChapter] = await Promise.all([
    client
      .from('ebook_series')
      .select('id, title, description')
      .eq('id', bookRow.series_id)
      .eq('status', 'published')
      .is('deleted_at', null),
    resolveOnlineDetailExerciseStats(
      client,
      ebookId,
      chapterRows,
      (answerStatsRes.data ?? []) as OnlineAnswerStatRow[],
    ),
  ])
  if (seriesRes.error) throw seriesRes.error
  const seriesRow = ((seriesRes.data ?? []) as Array<{ id: string; title: string; description: string | null }>)[0] ?? null

  const progressByChapterId = indexChapterProgress((chapterProgressRes.data ?? []) as OnlineChapterProgressRow[])
  const chapters = chapterRows.map((row) =>
    mapChapterSummary(row, progressByChapterId, statsByChapter.get(row.id)),
  )
  const inLibrary = ((libraryRes.data ?? []) as OnlineLibraryRow[]).some((row) => row.deleted_at === null)
  const bookProgressRows = (bookProgressRes.data ?? []) as OnlineBookProgressRow[]
  const latestBookProgress = latestByUpdatedAt(bookProgressRows)
  const resume = resolveOnlineResumeEvent(
    bookProgressRows,
    (chapterProgressRes.data ?? []) as OnlineChapterProgressRow[],
    readableChapterIdsOf(chapters),
  )
  const bookProgress: EbookBookProgress | null =
    latestBookProgress === null
      ? null
      : {
          ebookId: latestBookProgress.ebook_id,
          chapterId: latestBookProgress.chapter_id,
          pageId: latestBookProgress.page_id,
          blockId: latestBookProgress.block_id,
          readAt: latestBookProgress.read_at,
        }

  return {
    ebook: buildBookSummary(
      bookRow,
      seriesRow?.title ?? '',
      chapters.length,
      inLibrary,
      computeBookCompletionPct(chapters),
      resume,
      sumBookExerciseStats(chapters),
    ),
    seriesDescription: seriesRow?.description ?? null,
    chapters,
    translationLanguages: ((langsRes.data ?? []) as OnlineTranslationLangRow[]).map(mapTranslationLanguage),
    bookProgress,
  }
}

export async function fetchOnlineEbookChapterBundle(
  client: SupabaseClient,
  ebookId: string,
  chapterId: string,
): Promise<{ bundle: EbookChapterBundle; answers: StoredEbookAnswerRow[] } | null> {
  const [booksRes, chaptersRes, langsRes, audioRes, libraryRes, bookProgressRes, chapterProgressRes, answersRes] =
    await Promise.all([
      client
        .from('ebooks')
        .select(BOOK_SELECT)
        .eq('id', ebookId)
        .eq('is_visible', true)
        .eq('access_mode', 'public_authenticated')
        .is('deleted_at', null),
      client
        .from('ebook_chapters')
        .select(CHAPTER_SELECT)
        .eq('ebook_id', ebookId)
        .eq('is_visible', true)
        .is('deleted_at', null)
        .order('chapter_number', { ascending: true })
        .order('title', { ascending: true }),
      client
        .from('ebook_translation_languages')
        .select('language_id, position, languages(code, name)')
        .eq('ebook_id', ebookId)
        .eq('is_visible', true)
        .order('position', { ascending: true }),
      client
        .from('ebook_audio_tracks')
        .select('id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status')
        .eq('ebook_id', ebookId)
        .order('track_key', { ascending: true }),
      client.from('user_ebook_library').select('ebook_id, deleted_at').eq('ebook_id', ebookId),
      client
        .from('user_ebook_book_progress')
        .select('ebook_id, chapter_id, page_id, block_id, read_at, updated_at')
        .eq('ebook_id', ebookId),
      client
        .from('user_ebook_chapter_progress')
        .select('ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, updated_at')
        .eq('ebook_id', ebookId),
      client
        .from('user_ebook_answers')
        .select('block_id, item_id, exercise_version, answer_json, is_checked, client_event_at, deleted_at')
        .eq('chapter_id', chapterId)
        .order('client_event_at', { ascending: true }),
    ])

  for (const res of [booksRes, chaptersRes, langsRes, audioRes, libraryRes, bookProgressRes, chapterProgressRes, answersRes]) {
    if (res.error) throw res.error
  }

  const bookRow = ((booksRes.data ?? []) as OnlineBookRow[]).find((row) => row.id === ebookId) ?? null
  if (bookRow === null) return null

  const progressByChapterId = indexChapterProgress((chapterProgressRes.data ?? []) as OnlineChapterProgressRow[])
  const chapters = ((chaptersRes.data ?? []) as OnlineChapterRow[]).map((row) =>
    mapChapterSummary(row, progressByChapterId),
  )
  const chapter = chapters.find((item) => item.id === chapterId)
  if (chapter === undefined) return null

  const [seriesRes, revisionRes, transRevRes] = await Promise.all([
    client
      .from('ebook_series')
      .select('id, title')
      .eq('id', bookRow.series_id)
      .eq('status', 'published')
      .is('deleted_at', null),
    chapter.publishedRevisionId === null
      ? Promise.resolve({ data: [], error: null })
      : client
          .from('ebook_chapter_revisions')
          .select('id, chapter_id, ebook_id, revision_number, template_key, schema_version, min_template_version, document_json, media_asset_ids')
          .eq('id', chapter.publishedRevisionId),
    chapter.publishedRevisionId === null
      ? Promise.resolve({ data: [], error: null })
      : client
          .from('ebook_chapter_translation_revisions')
          .select('language_id, translations_json')
          .eq('revision_id', chapter.publishedRevisionId),
  ])

  for (const res of [seriesRes, revisionRes, transRevRes]) {
    if (res.error) throw res.error
  }

  const seriesRow = ((seriesRes.data ?? []) as Array<{ id: string; title: string }>)[0] ?? null
  const revisionRow = ((revisionRes.data ?? []) as OnlineRevisionRow[])[0] ?? null
  if (revisionRow !== null) indexRevisionDocument(revisionRow.id, revisionRow.document_json)
  const translationLanguages = ((langsRes.data ?? []) as OnlineTranslationLangRow[]).map(mapTranslationLanguage)
  const visibleLangIds = new Set(translationLanguages.map((lang) => lang.languageId))
  const translationsByLanguageId: Record<number, Record<string, string>> = {}
  for (const row of (transRevRes.data ?? []) as OnlineTranslationRevisionRow[]) {
    const langId = Number(row.language_id)
    if (visibleLangIds.has(langId)) {
      translationsByLanguageId[langId] = normalizeTranslationMap(row.translations_json)
    }
  }

  const audioTracks = ((audioRes.data ?? []) as OnlineAudioTrackRow[])
    .filter((row) => row.chapter_id === null || row.chapter_id === chapterId)
    .map(mapOnlineAudioTrack)

  const activeChapterProgress = progressByChapterId.get(chapterId) ?? null
  const inLibrary = ((libraryRes.data ?? []) as OnlineLibraryRow[]).some((row) => row.deleted_at === null)
  const resume = resolveOnlineResumeEvent(
    (bookProgressRes.data ?? []) as OnlineBookProgressRow[],
    (chapterProgressRes.data ?? []) as OnlineChapterProgressRow[],
    readableChapterIdsOf(chapters),
  )

  return {
    bundle: {
      ebook: buildBookSummary(
        bookRow,
        seriesRow?.title ?? '',
        chapters.length,
        inLibrary,
        computeBookCompletionPct(chapters),
        resume,
      ),
      chapters,
      chapter,
      revision: revisionRow === null ? null : mapOnlineRevision(revisionRow),
      translationLanguages,
      translationsByLanguageId,
      audioTracks,
      chapterProgress: activeChapterProgress === null ? null : mapOnlineChapterProgress(activeChapterProgress),
    },
    answers: ((answersRes.data ?? []) as OnlineAnswerRow[]).map(mapOnlineAnswer),
  }
}

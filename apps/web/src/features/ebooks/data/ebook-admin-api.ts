import type { SupabaseClient } from '@supabase/supabase-js'

import type {
  AdminAudioManagerData,
  AdminChapterStudioData,
  AdminEbookDetailData,
  AdminEbooksCatalogueData,
  AdminLanguageOption,
  AdminMediaAssetStatus,
} from '../domain/ebook-admin-models'

import {
  mapAudioTrack,
  mapBook,
  mapChapter,
  mapDraft,
  mapRevision,
  mapSeries,
  mapTranslation,
  type AudioTrackRecord,
  type BookRecord,
  type ChapterRecord,
  type DraftRecord,
  type LanguageRecord,
  type RevisionRecord,
  type SeriesRecord,
  type TranslationLangRecord,
  type TranslationRevisionRecord,
} from './ebook-admin-mappers'

export {
  attachAudioTrackMedia,
  isConflictError,
  publishChapterRevision,
  publishEbook,
  saveChapterDraft,
  setEbookTranslationLanguage,
  upsertAudioTrackSlot,
  upsertEbook,
  upsertEbookChapter,
  upsertEbookSeries,
  type UpsertBookInput,
  type UpsertChapterInput,
  type UpsertSeriesInput,
} from './ebook-admin-rpc'

async function listAdminLanguages(client: SupabaseClient): Promise<AdminLanguageOption[]> {
  const { data, error } = await client.from('languages').select('id, code, name').order('id')
  if (error) throw error
  return ((data ?? []) as LanguageRecord[]).map((row) => ({
    id: Number(row.id),
    ...(row.code ? { code: row.code } : {}),
    name: row.name,
  }))
}

export async function listAdminEbooksCatalogue(client: SupabaseClient): Promise<AdminEbooksCatalogueData> {
  const [seriesRes, booksRes, languages] = await Promise.all([
    client.from('ebook_series').select('id, slug, title, description, language_id, cover_media_id, status, sort_order, updated_at').is('deleted_at', null).order('sort_order'),
    client.from('ebooks').select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status, updated_at').is('deleted_at', null).order('updated_at', { ascending: false }),
    listAdminLanguages(client),
  ])
  if (seriesRes.error) throw seriesRes.error
  if (booksRes.error) throw booksRes.error
  return {
    series: ((seriesRes.data ?? []) as SeriesRecord[]).map(mapSeries),
    books: ((booksRes.data ?? []) as BookRecord[]).map(mapBook),
    languages,
  }
}

export async function loadAdminEbookDetail(client: SupabaseClient, ebookId: string): Promise<AdminEbookDetailData> {
  const [booksRes, seriesRes, translationsRes, chaptersRes, revisionsRes, tracksRes, languages] = await Promise.all([
    client.from('ebooks').select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status, updated_at').eq('id', ebookId).is('deleted_at', null),
    client.from('ebook_series').select('id, slug, title, description, language_id, cover_media_id, status, sort_order, updated_at').is('deleted_at', null).order('sort_order'),
    client.from('ebook_translation_languages').select('ebook_id, language_id, status, position').eq('ebook_id', ebookId).order('position'),
    client.from('ebook_chapters').select('id, ebook_id, chapter_number, title, page_label_range, status, published_revision_id, updated_at').eq('ebook_id', ebookId).is('deleted_at', null).order('chapter_number'),
    client.from('ebook_chapter_revisions').select('id, revision_number').eq('ebook_id', ebookId),
    client.from('ebook_audio_tracks').select('id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status, updated_at').eq('ebook_id', ebookId).order('track_key'),
    listAdminLanguages(client),
  ])
  if (booksRes.error) throw booksRes.error
  if (seriesRes.error) throw seriesRes.error
  if (translationsRes.error) throw translationsRes.error
  if (chaptersRes.error) throw chaptersRes.error
  if (revisionsRes.error) throw revisionsRes.error
  if (tracksRes.error) throw tracksRes.error

  const allSeries = ((seriesRes.data ?? []) as SeriesRecord[]).map(mapSeries)
  const bookRecord = ((booksRes.data ?? []) as BookRecord[]).find((row) => row.id === ebookId) ?? null
  const book = bookRecord === null ? null : mapBook(bookRecord)
  const series = book === null ? null : (allSeries.find((row) => row.id === book.seriesId) ?? null)
  const revNumberById = new Map<string, number>()
  for (const rev of (revisionsRes.data ?? []) as Array<{ id: string; revision_number: number }>) {
    revNumberById.set(rev.id, Number(rev.revision_number))
  }
  const chapters = ((chaptersRes.data ?? []) as ChapterRecord[])
    .filter((row) => row.ebook_id === ebookId)
    .map((row) => mapChapter(row, revNumberById))
  const translations = ((translationsRes.data ?? []) as TranslationLangRecord[])
    .filter((row) => row.ebook_id === ebookId)
    .map(mapTranslation)

  const audioTracks = ((tracksRes.data ?? []) as AudioTrackRecord[])
    .filter((row) => row.ebook_id === ebookId)
    .map(mapAudioTrack)

  return { book, series, allSeries, translations, chapters, audioTracks, languages }
}

export async function loadAdminChapterStudio(
  client: SupabaseClient,
  ebookId: string,
  chapterId: string,
): Promise<AdminChapterStudioData> {
  const [booksRes, chaptersRes, draftsRes, revisionsRes, transRevsRes, translationsRes, languages] = await Promise.all([
    client.from('ebooks').select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status, updated_at').eq('id', ebookId).is('deleted_at', null),
    client.from('ebook_chapters').select('id, ebook_id, chapter_number, title, page_label_range, status, published_revision_id, updated_at').eq('id', chapterId).is('deleted_at', null),
    client.from('ebook_chapter_drafts').select('chapter_id, schema_version, min_template_version, document_json, draft_translations_json, media_asset_ids, candidate_hash, updated_at').eq('chapter_id', chapterId),
    client.from('ebook_chapter_revisions').select('id, chapter_id, revision_number, template_key, schema_version, min_template_version, document_json, media_asset_ids, content_hash, published_at').eq('chapter_id', chapterId).order('revision_number', { ascending: false }),
    client.from('ebook_chapter_translation_revisions').select('revision_id, chapter_id, language_id, translations_json').eq('chapter_id', chapterId),
    client.from('ebook_translation_languages').select('ebook_id, language_id, status, position').eq('ebook_id', ebookId).order('position'),
    listAdminLanguages(client),
  ])
  if (booksRes.error) throw booksRes.error
  if (chaptersRes.error) throw chaptersRes.error
  if (draftsRes.error) throw draftsRes.error
  if (revisionsRes.error) throw revisionsRes.error
  if (transRevsRes.error) throw transRevsRes.error
  if (translationsRes.error) throw translationsRes.error

  const bookRow = ((booksRes.data ?? []) as BookRecord[]).find((row) => row.id === ebookId) ?? null
  const chapterRow = ((chaptersRes.data ?? []) as ChapterRecord[]).find((row) => row.id === chapterId && row.ebook_id === ebookId) ?? null
  const revisionRows = ((revisionsRes.data ?? []) as RevisionRecord[]).filter((row) => row.chapter_id === chapterId)
  const revNumberById = new Map<string, number>(revisionRows.map((row) => [row.id, Number(row.revision_number)]))
  const chapter = chapterRow === null ? null : mapChapter(chapterRow, revNumberById)
  const publishedRevRow =
    chapter?.publishedRevisionId !== null && chapter?.publishedRevisionId !== undefined
      ? (revisionRows.find((row) => row.id === chapter.publishedRevisionId) ?? null)
      : null
  const draftRow = ((draftsRes.data ?? []) as DraftRecord[]).find((row) => row.chapter_id === chapterId) ?? null
  const publishedTranslationsByLangId: Record<number, Record<string, string>> = {}
  if (publishedRevRow !== null) {
    for (const row of (transRevsRes.data ?? []) as TranslationRevisionRecord[]) {
      if (row.revision_id === publishedRevRow.id && row.translations_json !== null) {
        publishedTranslationsByLangId[Number(row.language_id)] = row.translations_json
      }
    }
  }

  return {
    book: bookRow === null ? null : mapBook(bookRow),
    chapter,
    draft: draftRow === null ? null : mapDraft(draftRow),
    publishedRevision: publishedRevRow === null ? null : mapRevision(publishedRevRow),
    revisionDocuments: [...revisionRows]
      .sort((left, right) => Number(right.revision_number) - Number(left.revision_number))
      .map((row) => row.document_json),
    publishedTranslationsByLangId,
    translations: ((translationsRes.data ?? []) as TranslationLangRecord[])
      .filter((row) => row.ebook_id === ebookId)
      .map(mapTranslation),
    languages,
  }
}

export async function loadMediaAssetStatuses(
  client: SupabaseClient,
  mediaAssetIds: readonly string[],
): Promise<Record<string, AdminMediaAssetStatus>> {
  if (mediaAssetIds.length === 0) return {}
  const uniqueIds = [...new Set(mediaAssetIds)]
  const { data, error } = await client.from('media_assets').select('id, status').in('id', uniqueIds)
  if (error) throw error
  const byId = new Map<string, string>()
  for (const row of (data ?? []) as Array<{ id: string; status: string }>) {
    byId.set(row.id, row.status)
  }
  const result: Record<string, AdminMediaAssetStatus> = {}
  for (const id of uniqueIds) {
    const status = byId.get(id)
    result[id] = status === 'published' ? 'published' : status === 'draft' ? 'draft' : 'missing'
  }
  return result
}

export async function loadAdminAudioTracks(client: SupabaseClient, ebookId: string): Promise<AdminAudioManagerData> {
  const [booksRes, chaptersRes, tracksRes] = await Promise.all([
    client.from('ebooks').select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status, updated_at').eq('id', ebookId).is('deleted_at', null),
    client.from('ebook_chapters').select('id, ebook_id, chapter_number, title, page_label_range, status, published_revision_id, updated_at').eq('ebook_id', ebookId).is('deleted_at', null).order('chapter_number'),
    client.from('ebook_audio_tracks').select('id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status, updated_at').eq('ebook_id', ebookId).order('track_key'),
  ])
  if (booksRes.error) throw booksRes.error
  if (chaptersRes.error) throw chaptersRes.error
  if (tracksRes.error) throw tracksRes.error

  const bookRow = ((booksRes.data ?? []) as BookRecord[]).find((row) => row.id === ebookId) ?? null
  const emptyRevs = new Map<string, number>()
  return {
    book: bookRow === null ? null : mapBook(bookRow),
    chapters: ((chaptersRes.data ?? []) as ChapterRecord[])
      .filter((row) => row.ebook_id === ebookId)
      .map((row) => mapChapter(row, emptyRevs)),
    tracks: ((tracksRes.data ?? []) as AudioTrackRecord[])
      .filter((row) => row.ebook_id === ebookId)
      .map(mapAudioTrack),
  }
}

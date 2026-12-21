import type { SupabaseClient } from '@supabase/supabase-js'

import { buildContinueEbooks, readableChapterIdsByBook, type OnlineContinueEbooks } from '../domain/continue-ebook-model'

export interface OnlinePaletteEbook {
  id: string
  title: string
  level: string | null
  seriesTitle: string
  chapterCount: number
}

interface LookupBookRow {
  id: string
  series_id: string
  title: string
  level: string | null
  cover_media_id: string | null
}

interface LookupSeriesRow {
  id: string
  title: string
  sort_order: number | null
}

interface LookupChapterRow {
  id: string
  ebook_id: string
  chapter_number: number
  title: string
  published_revision_id: string | null
}

interface LookupProgressRow {
  ebook_id: string
  chapter_id: string | null
  completion_pct?: number | null
  read_at: string | null
  updated_at: string | null
}

function visibleBooks(client: SupabaseClient) {
  return client
    .from('ebooks')
    .select('id, series_id, title, level, cover_media_id')
    .eq('is_visible', true)
    .eq('access_mode', 'public_authenticated')
    .is('deleted_at', null)
    .order('title', { ascending: true })
}

function publishedSeries(client: SupabaseClient) {
  return client.from('ebook_series').select('id, title, sort_order').eq('status', 'published').is('deleted_at', null)
}

function visibleChapters(client: SupabaseClient) {
  return client
    .from('ebook_chapters')
    .select('id, ebook_id, chapter_number, title, published_revision_id')
    .eq('is_visible', true)
    .is('deleted_at', null)
}

export async function fetchOnlinePaletteEbooks(client: SupabaseClient): Promise<OnlinePaletteEbook[]> {
  const [booksRes, seriesRes, chaptersRes] = await Promise.all([
    visibleBooks(client),
    publishedSeries(client),
    visibleChapters(client),
  ])
  for (const res of [booksRes, seriesRes, chaptersRes]) {
    if (res.error) throw res.error
  }
  const seriesById = new Map(((seriesRes.data ?? []) as LookupSeriesRow[]).map((row) => [row.id, row]))
  const chapterCounts = new Map<string, number>()
  for (const row of (chaptersRes.data ?? []) as LookupChapterRow[]) {
    chapterCounts.set(row.ebook_id, (chapterCounts.get(row.ebook_id) ?? 0) + 1)
  }
  return ((booksRes.data ?? []) as LookupBookRow[])
    .map((row) => {
      const series = seriesById.get(row.series_id)
      return {
        sortOrder: series?.sort_order ?? 9999,
        entry: {
          id: row.id,
          title: row.title,
          level: row.level,
          seriesTitle: series?.title ?? '',
          chapterCount: chapterCounts.get(row.id) ?? 0,
        },
      }
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.entry.title.localeCompare(b.entry.title))
    .map((item) => item.entry)
}

export async function fetchOnlineContinueEbooks(client: SupabaseClient, limit: number): Promise<OnlineContinueEbooks> {
  const [booksRes, seriesRes, chaptersRes, bookProgressRes, chapterProgressRes] = await Promise.all([
    visibleBooks(client),
    publishedSeries(client),
    visibleChapters(client),
    client.from('user_ebook_book_progress').select('ebook_id, chapter_id, read_at, updated_at'),
    client.from('user_ebook_chapter_progress').select('ebook_id, chapter_id, completion_pct, read_at, updated_at'),
  ])
  for (const res of [booksRes, seriesRes, chaptersRes, bookProgressRes, chapterProgressRes]) {
    if (res.error) throw res.error
  }
  const seriesById = new Map(((seriesRes.data ?? []) as LookupSeriesRow[]).map((row) => [row.id, row]))
  const toProgress = (row: LookupProgressRow) => ({
    ebookId: row.ebook_id,
    chapterId: row.chapter_id,
    readAt: row.read_at,
    updatedAt: row.updated_at,
  })
  const books = ((booksRes.data ?? []) as LookupBookRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    seriesTitle: seriesById.get(row.series_id)?.title ?? '',
    level: row.level,
    coverMediaId: row.cover_media_id,
  }))
  const chapters = ((chaptersRes.data ?? []) as LookupChapterRow[]).map((row) => ({
    id: row.id,
    ebookId: row.ebook_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    publishedRevisionId: row.published_revision_id,
  }))
  const rows = buildContinueEbooks(
    {
      books,
      chapters,
      bookProgress: ((bookProgressRes.data ?? []) as LookupProgressRow[]).map(toProgress),
      chapterProgress: ((chapterProgressRes.data ?? []) as LookupProgressRow[]).map((row) => ({
        ...toProgress(row),
        completionPct: Number(row.completion_pct ?? 0),
      })),
    },
    limit,
  )
  return { rows, readableChapterIdsByBook: readableChapterIdsByBook(books, chapters) }
}

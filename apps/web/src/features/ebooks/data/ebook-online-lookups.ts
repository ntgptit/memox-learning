import type { SupabaseClient } from '@supabase/supabase-js'

import { buildContinueEbooks, readableChapterIdsByBook, type OnlineContinueEbooks } from '../domain/continue-ebook-model'

export interface OnlinePaletteEbook {
  id: string
  title: string
  level: string | null
  seriesTitle: string
  chapterCount: number
}

export interface OnlineCatalogueEbook extends OnlinePaletteEbook {
  coverMediaId: string | null
}

export interface OnlineContinueEbooksWithCatalogue extends OnlineContinueEbooks {
  catalogue: OnlineCatalogueEbook[]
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

const NO_SERIES_SORT_ORDER = 9999

function catalogueEbooks(
  bookRows: readonly LookupBookRow[],
  seriesRows: readonly LookupSeriesRow[],
  chapterRows: readonly LookupChapterRow[],
): OnlineCatalogueEbook[] {
  const seriesById = new Map(seriesRows.map((row) => [row.id, row]))
  const chapterCounts = new Map<string, number>()
  for (const row of chapterRows) {
    chapterCounts.set(row.ebook_id, (chapterCounts.get(row.ebook_id) ?? 0) + 1)
  }
  return bookRows
    .map((row) => {
      const series = seriesById.get(row.series_id)
      return {
        sortOrder: series?.sort_order ?? NO_SERIES_SORT_ORDER,
        entry: {
          id: row.id,
          title: row.title,
          level: row.level,
          seriesTitle: series?.title ?? '',
          coverMediaId: row.cover_media_id,
          chapterCount: chapterCounts.get(row.id) ?? 0,
        },
      }
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.entry.title.localeCompare(b.entry.title))
    .map((item) => item.entry)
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
  return catalogueEbooks(
    (booksRes.data ?? []) as LookupBookRow[],
    (seriesRes.data ?? []) as LookupSeriesRow[],
    (chaptersRes.data ?? []) as LookupChapterRow[],
  ).map(({ id, title, level, seriesTitle, chapterCount }) => ({ id, title, level, seriesTitle, chapterCount }))
}

export async function fetchOnlineContinueEbooks(client: SupabaseClient, limit: number): Promise<OnlineContinueEbooksWithCatalogue> {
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
  const chapterRows = (chaptersRes.data ?? []) as LookupChapterRow[]
  const catalogue = catalogueEbooks((booksRes.data ?? []) as LookupBookRow[], (seriesRes.data ?? []) as LookupSeriesRow[], chapterRows)
  const toProgress = (row: LookupProgressRow) => ({
    ebookId: row.ebook_id,
    chapterId: row.chapter_id,
    readAt: row.read_at,
    updatedAt: row.updated_at,
  })
  const chapters = chapterRows.map((row) => ({
    id: row.id,
    ebookId: row.ebook_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    publishedRevisionId: row.published_revision_id,
  }))
  const rows = buildContinueEbooks(
    {
      books: catalogue,
      chapters,
      bookProgress: ((bookProgressRes.data ?? []) as LookupProgressRow[]).map(toProgress),
      chapterProgress: ((chapterProgressRes.data ?? []) as LookupProgressRow[]).map((row) => ({
        ...toProgress(row),
        completionPct: Number(row.completion_pct ?? 0),
      })),
    },
    limit,
  )
  return { rows, readableChapterIdsByBook: readableChapterIdsByBook(catalogue, chapters), catalogue }
}

import { tableOffset, type TablePage, type TableSpec, type TableState } from '@/shared/lib/table-state'

import type { AdminEbookRow, AdminEbookSeriesRow, AdminEbookStatus } from './ebook-admin-models'

export const ADMIN_EBOOK_STATUSES: readonly AdminEbookStatus[] = ['draft', 'published', 'archived']
export const ADMIN_EBOOK_SORT_KEYS = ['updated', 'title', 'level', 'series', 'status'] as const
export type AdminEbookSortKey = (typeof ADMIN_EBOOK_SORT_KEYS)[number]

const STATUS_RANK: Readonly<Record<AdminEbookStatus, number>> = { draft: 0, published: 1, archived: 2 }

export function adminEbookTableSpec(seriesIds: readonly string[] = []): TableSpec {
  return {
    filters: [
      { id: 'series', accepts: (value) => seriesIds.length === 0 || seriesIds.includes(value) },
      { id: 'status', accepts: (value) => (ADMIN_EBOOK_STATUSES as readonly string[]).includes(value) },
    ],
    sortKeys: ADMIN_EBOOK_SORT_KEYS,
    defaultSort: { key: 'updated', dir: 'desc' },
  }
}

export const ADMIN_EBOOK_TABLE: TableSpec = adminEbookTableSpec()

export interface AdminEbookTableRow {
  book: AdminEbookRow
  series: AdminEbookSeriesRow | null
}

function folded(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase()
}

export function matchesEbookSearch(row: AdminEbookTableRow, search: string): boolean {
  const needle = folded(search.trim())
  if (needle === '') return true
  return [row.book.title, row.book.slug, row.book.level, row.series?.title ?? ''].some((field) => folded(field).includes(needle))
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { sensitivity: 'base', numeric: true })
}

function compareBy(key: string, a: AdminEbookTableRow, b: AdminEbookTableRow): number {
  switch (key) {
    case 'title':
      return compareText(a.book.title, b.book.title)
    case 'level':
      return compareText(a.book.level, b.book.level)
    case 'series':
      return compareText(a.series?.title ?? '', b.series?.title ?? '')
    case 'status':
      return STATUS_RANK[a.book.status] - STATUS_RANK[b.book.status]
    default:
      return Date.parse(a.book.updatedAt) - Date.parse(b.book.updatedAt)
  }
}

export function adminEbookRows(books: readonly AdminEbookRow[], series: readonly AdminEbookSeriesRow[]): AdminEbookTableRow[] {
  const seriesById = new Map(series.map((item) => [item.id, item]))
  return books.map((book) => ({ book, series: seriesById.get(book.seriesId) ?? null }))
}

export function filterAdminEbooks(rows: readonly AdminEbookTableRow[], state: Pick<TableState, 'search' | 'filters' | 'sort'>): AdminEbookTableRow[] {
  const seriesId = state.filters.series
  const status = state.filters.status
  const kept = rows.filter((row) => (seriesId === undefined || row.book.seriesId === seriesId) && (status === undefined || row.book.status === status) && matchesEbookSearch(row, state.search))
  const sign = state.sort.dir === 'asc' ? 1 : -1
  return kept.toSorted((a, b) => sign * compareBy(state.sort.key, a, b) || compareText(a.book.title, b.book.title) || a.book.id.localeCompare(b.book.id))
}

export function adminEbookPage(rows: readonly AdminEbookTableRow[], state: TableState): TablePage<AdminEbookTableRow> {
  const filtered = filterAdminEbooks(rows, state)
  const offset = tableOffset(state)
  return { rows: filtered.slice(offset, offset + state.size), total: filtered.length }
}

export interface AdminEbookStatusCounts {
  all: number
  draft: number
  published: number
  archived: number
}

export function adminEbookStatusCounts(rows: readonly AdminEbookTableRow[]): AdminEbookStatusCounts {
  const counts: AdminEbookStatusCounts = { all: rows.length, draft: 0, published: 0, archived: 0 }
  for (const row of rows) counts[row.book.status] += 1
  return counts
}

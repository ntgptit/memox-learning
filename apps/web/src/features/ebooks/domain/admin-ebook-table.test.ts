import { describe, expect, it } from 'vitest'

import { parseTableState, type TableState } from '@/shared/lib/table-state'

import { ADMIN_EBOOK_TABLE, adminEbookPage, adminEbookRows, adminEbookStatusCounts, adminEbookTableSpec, filterAdminEbooks, matchesEbookSearch } from './admin-ebook-table'
import type { AdminEbookRow, AdminEbookSeriesRow, AdminEbookStatus } from './ebook-admin-models'

const series = (id: string, title: string): AdminEbookSeriesRow => ({ id, slug: id, title, description: '', languageId: 1, coverMediaId: null, status: 'published', sortOrder: 0, updatedAt: '2026-12-01T00:00:00Z' })

const book = (id: string, seriesId: string, title: string, status: AdminEbookStatus, updatedAt: string, level = 'A1'): AdminEbookRow => ({
  id, seriesId, slug: `${id}-slug`, title, level, templateKey: 'tpl', fidelityTier: 'crafted', sourceLanguageId: 1, coverMediaId: null, accessMode: 'public_authenticated', status, updatedAt,
})

const SERIES = [series('s1', 'Tiếng Hàn tổng hợp'), series('s2', 'Đọc hiểu TOPIK')]
const ROWS = adminEbookRows(
  [
    book('b1', 's1', 'Sơ cấp 1', 'published', '2026-12-10T00:00:00Z', 'A1'),
    book('b2', 's1', 'Sơ cấp 2', 'draft', '2026-12-15T00:00:00Z', 'A2'),
    book('b3', 's2', 'Đọc hiểu 1', 'archived', '2026-12-01T00:00:00Z', 'B1'),
    book('b4', 'gone', 'Không bộ', 'draft', '2026-12-12T00:00:00Z', 'B2'),
  ],
  SERIES,
)

const state = (change: Partial<TableState> = {}): TableState => ({ ...parseTableState({}, ADMIN_EBOOK_TABLE), ...change })
const ids = (rows: readonly { book: AdminEbookRow }[]) => rows.map((row) => row.book.id)

describe('the admin ebooks table', () => {
  it('joins each book with its series, none when the series is gone', () => {
    expect(ROWS.map((row) => row.series?.id ?? null)).toEqual(['s1', 's1', 's2', null])
  })

  it('reads its URL state: series and status filters, the newest edited first by default', () => {
    const spec = adminEbookTableSpec(['s1', 's2'])
    expect(parseTableState({ series: 's2', status: 'draft', sort: 'title.asc' }, spec)).toMatchObject({ filters: { series: 's2', status: 'draft' }, sort: { key: 'title', dir: 'asc' } })
    expect(parseTableState({ series: 'nope', status: 'deleted', sort: 'size.asc' }, spec)).toMatchObject({ filters: {}, sort: { key: 'updated', dir: 'desc' } })
    expect(ids(filterAdminEbooks(ROWS, state()))).toEqual(['b2', 'b4', 'b1', 'b3'])
  })

  it('searches title, slug, level and series without accents or case', () => {
    expect(matchesEbookSearch(ROWS[0]!, 'so cap')).toBe(true)
    expect(matchesEbookSearch(ROWS[2]!, 'DOC HIEU')).toBe(true)
    expect(matchesEbookSearch(ROWS[2]!, 'topik')).toBe(true)
    expect(matchesEbookSearch(ROWS[1]!, 'b2-slug')).toBe(true)
    expect(matchesEbookSearch(ROWS[1]!, 'a2')).toBe(true)
    expect(matchesEbookSearch(ROWS[1]!, '   ')).toBe(true)
    expect(ids(filterAdminEbooks(ROWS, state({ search: 'tong hop' })))).toEqual(['b2', 'b1'])
  })

  it('filters by series and by status together', () => {
    expect(ids(filterAdminEbooks(ROWS, state({ filters: { series: 's1' } })))).toEqual(['b2', 'b1'])
    expect(ids(filterAdminEbooks(ROWS, state({ filters: { status: 'draft' } })))).toEqual(['b2', 'b4'])
    expect(ids(filterAdminEbooks(ROWS, state({ filters: { series: 's1', status: 'published' } })))).toEqual(['b1'])
  })

  it('sorts by title, level, series and status, each way, with the title breaking ties', () => {
    expect(ids(filterAdminEbooks(ROWS, state({ sort: { key: 'title', dir: 'asc' } })))).toEqual(['b3', 'b4', 'b1', 'b2'])
    expect(ids(filterAdminEbooks(ROWS, state({ sort: { key: 'level', dir: 'desc' } })))).toEqual(['b4', 'b3', 'b2', 'b1'])
    expect(ids(filterAdminEbooks(ROWS, state({ sort: { key: 'series', dir: 'asc' } })))).toEqual(['b4', 'b3', 'b1', 'b2'])
    expect(ids(filterAdminEbooks(ROWS, state({ sort: { key: 'status', dir: 'asc' } })))).toEqual(['b4', 'b2', 'b1', 'b3'])
    expect(ids(filterAdminEbooks(ROWS, state({ sort: { key: 'updated', dir: 'asc' } })))).toEqual(['b3', 'b1', 'b4', 'b2'])
  })

  it('pages the filtered rows and tells the total', () => {
    expect(adminEbookPage(ROWS, state({ size: 20 }))).toMatchObject({ total: 4 })
    const second = adminEbookPage(ROWS, { ...state(), size: 3, page: 2 })
    expect(second.total).toBe(4)
    expect(ids(second.rows)).toEqual(['b3'])
    expect(adminEbookPage(ROWS, { ...state({ filters: { status: 'archived' } }), page: 3 })).toEqual({ rows: [], total: 1 })
  })

  it('counts the books of each status for the filter chips', () => {
    expect(adminEbookStatusCounts(ROWS)).toEqual({ all: 4, draft: 2, published: 1, archived: 1 })
    expect(adminEbookStatusCounts([])).toEqual({ all: 0, draft: 0, published: 0, archived: 0 })
  })
})

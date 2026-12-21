import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readContinueEbooks } from './continue-reading'

describe('readContinueEbooks (local SQLite, works offline)', () => {
  it('returns empty array when no ebook progress exists', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    expect(await readContinueEbooks(database)).toEqual([])
  })

  it('returns recently read ebooks ordered by latest timestamp and falls back to chapter progress', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    database.raw.exec(`
      INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES
        ('s1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình', 5, 1, '2026-12-10T00:00:00.000Z');
      INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
        ('eb-1', 's1', 'book-1', 'Tiếng Hàn tổng hợp · Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('eb-2', 's1', 'book-2', 'Tiếng Hàn tổng hợp · Sơ cấp 2', 'Sơ cấp 2', 'korean-general/book-2', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-1', 'eb-1', 1, 'Bài 1: Giới thiệu', '31–50', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-2', 'eb-1', 2, 'Bài 2: Trường học', '51–70', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-3', 'eb-2', 1, 'Bài 1: Kế hoạch', '15–32', 'rev-3', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
        ('u1:eb-1', 'u1', 'eb-1', 'ch-1', 'p1', 'b1', '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('u1:ch-1', 'u1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 2, 60, '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z'),
        ('u1:ch-3', 'u1', 'eb-2', 'ch-3', 'rev-3', 'p1', 'b1', 0, 1, 50, '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
    `)

    const result = await readContinueEbooks(database)
    expect(result).toEqual([
      {
        ebookId: 'eb-2',
        title: 'Tiếng Hàn tổng hợp · Sơ cấp 2',
        seriesTitle: 'Tiếng Hàn tổng hợp',
        level: 'Sơ cấp 2',
        coverMediaId: null,
        chapterId: 'ch-3',
        chapterNumber: 1,
        chapterTitle: 'Bài 1: Kế hoạch',
        chapterCount: 1,
        completionPct: 50,
        readAt: '2026-12-14T09:00:00.000Z',
        firstChapterId: 'ch-3',
        isFinished: false,
      },
      {
        ebookId: 'eb-1',
        title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
        seriesTitle: 'Tiếng Hàn tổng hợp',
        level: 'Sơ cấp 1',
        coverMediaId: null,
        chapterId: 'ch-1',
        chapterNumber: 1,
        chapterTitle: 'Bài 1: Giới thiệu',
        chapterCount: 2,
        completionPct: 30,
        readAt: '2026-12-12T08:00:00.000Z',
        firstChapterId: 'ch-1',
        isFinished: false,
      },
    ])
    expect((await readContinueEbooks(database, 1)).map((item) => item.ebookId)).toEqual(['eb-2'])
  })

  it('falls back to the latest still-visible chapter when the newest progress points at a hidden chapter', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    database.raw.exec(`
      INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
        ('eb-1', 's1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-a', 'eb-1', 1, 'Bài 1', '1–10', 'rev-a', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-c', 'eb-1', 3, 'Bài 3', '21–30', 'rev-c', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
        ('u1:eb-1', 'u1', 'eb-1', 'ch-b-hidden', 'p1', 'b1', '2026-12-15T08:00:00.000Z', '2026-12-15T08:00:00.000Z', '2026-12-15T08:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('u1:ch-a', 'u1', 'eb-1', 'ch-a', 'rev-a', 'p1', 'b1', 0, 2, 40, '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z'),
        ('u1:ch-b-hidden', 'u1', 'eb-1', 'ch-b-hidden', 'rev-b', 'p1', 'b1', 0, 2, 70, '2026-12-15T08:00:00.000Z', '2026-12-15T08:00:00.000Z', '2026-12-15T08:00:00.000Z');
    `)

    const [item] = await readContinueEbooks(database)
    expect(item).toMatchObject({ ebookId: 'eb-1', chapterId: 'ch-a', readAt: '2026-12-12T08:00:00.000Z', chapterCount: 2, completionPct: 20 })
  })

  it('never rounds an unfinished book up to 100 % and flags a book finished only when every chapter is done', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    database.raw.exec(`
      INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
        ('eb-1', 's1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-1', 'eb-1', 1, 'Bài 1', '1–10', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-2', 'eb-1', 2, 'Bài 2', '11–20', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('u1:ch-1', 'u1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 9, 100, '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z', '2026-12-12T08:00:00.000Z'),
        ('u1:ch-2', 'u1', 'eb-1', 'ch-2', 'rev-2', 'p1', 'b1', 0, 8, 99, '2026-12-13T08:00:00.000Z', '2026-12-13T08:00:00.000Z', '2026-12-13T08:00:00.000Z');
    `)

    expect((await readContinueEbooks(database))[0]).toMatchObject({ completionPct: 99, isFinished: false, firstChapterId: 'ch-1' })

    database.raw.exec(`UPDATE user_ebook_chapter_progress SET completion_pct = 100 WHERE id = 'u1:ch-2'`)
    expect((await readContinueEbooks(database))[0]).toMatchObject({ completionPct: 100, isFinished: true, chapterId: 'ch-2' })
  })
})

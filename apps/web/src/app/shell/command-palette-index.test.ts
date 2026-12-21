import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../tests/sqlite-test-database'

import {
  buildPaletteEbookEntries,
  filterPaletteEntries,
  matchPaletteScore,
  paletteEbookSubtitle,
  readPaletteSnapshot,
} from './command-palette-index'

describe('command-palette-index', () => {
  it('scores exact and prefix matches higher and matches Vietnamese without diacritics', () => {
    expect(matchPaletteScore('Món ăn Hàn Quốc', 'mon an')).toBeGreaterThan(matchPaletteScore('Từ vựng món ăn', 'mon an'))
    expect(matchPaletteScore('TOPIK I Đề số 3', 'topik de 3')).toBeGreaterThan(0)
    expect(matchPaletteScore('Giao thông', 'khong khop')).toBe(0)

    const filtered = filterPaletteEntries(
      [
        { id: '1', label: 'Học tiếng Hàn giao tiếp' },
        { id: '2', label: 'Giao tiếp hàng ngày' },
        { id: '3', label: 'Giao tiếp' },
      ],
      'giao tiep',
      (item) => item.label,
      5,
    )
    expect(filtered.map((item) => item.id)).toEqual(['3', '2', '1'])
  })

  it('reads decks, cards, published exams, and stories offline from local SQLite', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const now = '2026-12-13T00:00:00.000Z'

    await database.execute(
      `INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at)
       VALUES ('d1', 'u1', NULL, 1, 2, 'Món ăn Hàn Quốc', NULL, 0, ?, ?),
              ('d2', 'u1', NULL, 1, 2, 'Ẩn đi', NULL, 1, ?, ?)`,
      [now, now, now, now],
    )
    await database.execute(
      `INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES ('c1', 'u1', 'd1', ?, ?)`,
      [now, now],
    )
    await database.execute(
      `INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at)
       VALUES ('s1', 'u1', 'c1', 'first', '국수', ?, ?),
              ('s2', 'u1', 'c1', 'second', 'Mì sợi', ?, ?)`,
      [now, now, now, now],
    )
    await database.execute(
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES ('v1', 'e1', 1, 'sc1', 70, 200, 6000, ?, NULL, ?, ?, '[]', '{}'),
              ('v2', 'e2', 1, 'sc1', 70, 200, 6000, ?, ?, ?, ?, '[]', '{}')`,
      [
        now,
        JSON.stringify({ code: 'TOPIK-1', title: 'TOPIK I Đề số 1' }),
        JSON.stringify({ code: 'topik1', name: 'TOPIK I' }),
        now,
        now,
        JSON.stringify({ code: 'TOPIK-OLD', title: 'Đề đã gỡ' }),
        JSON.stringify({ code: 'topik1', name: 'TOPIK I' }),
      ],
    )
    await database.execute(
      `INSERT INTO stories (id, title, description, is_learnable, is_completed, first_published_at, updated_at)
       VALUES ('st1', 'Chuyến tàu đi Gangneung', 'Truyện ngắn sơ cấp', 1, 1, ?, ?)`,
      [now, now],
    )
    await database.execute(
      `INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at)
       VALUES ('ser1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình', 5, 1, ?)`,
      [now],
    )
    await database.execute(
      `INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at)
       VALUES ('eb1', 'ser1', 'book-1', 'Tiếng Hàn tổng hợp · Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', ?, ?)`,
      [now, now],
    )

    const snapshot = await readPaletteSnapshot(database)
    expect(snapshot.decks.map((deck) => deck.name)).toEqual(['Món ăn Hàn Quốc'])
    expect(snapshot.cards).toEqual([
      expect.objectContaining({ id: 'c1', deckId: 'd1', firstText: '국수', secondText: 'Mì sợi', deckName: 'Món ăn Hàn Quốc' }),
    ])
    expect(snapshot.exams).toEqual([
      expect.objectContaining({ examId: 'e1', title: 'TOPIK I Đề số 1', formatName: 'TOPIK I' }),
    ])
    expect(snapshot.ebooks).toEqual([
      expect.objectContaining({
        id: 'eb1',
        title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
        seriesTitle: 'Tiếng Hàn tổng hợp',
        level: 'Sơ cấp 1',
        subtitle: '',
        chapterCount: 0,
      }),
    ])
    expect(snapshot.stories).toEqual([
      expect.objectContaining({ id: 'st1', title: 'Chuyến tàu đi Gangneung', description: 'Truyện ngắn sơ cấp' }),
    ])
  })

  it('finds card #405, exam #105, and story #105 without pre-filter LIMIT truncation', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const base = Date.parse('2026-12-13T00:00:00.000Z')
    const isoAt = (offsetMinutes: number) => new Date(base + offsetMinutes * 60_000).toISOString()

    await database.execute(
      `INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at)
       VALUES ('d1', 'u1', NULL, 1, 2, 'Từ vựng tổng hợp', NULL, 0, ?, ?)`,
      [isoAt(0), isoAt(0)],
    )

    for (let i = 1; i <= 405; i += 1) {
      const ts = isoAt(500 - i)
      const first = i === 405 ? '초콜릿-đặc-biệt-405' : `word-${i}`
      const second = i === 405 ? 'Sô cô la 405' : `meaning-${i}`
      await database.execute(`INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, 'u1', 'd1', ?, ?)`, [`c${i}`, ts, ts])
      await database.execute(
        `INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at)
         VALUES (?, 'u1', ?, 'first', ?, ?, ?), (?, 'u1', ?, 'second', ?, ?, ?)`,
        [`s${i}a`, `c${i}`, first, ts, ts, `s${i}b`, `c${i}`, second, ts, ts],
      )
    }

    for (let i = 1; i <= 105; i += 1) {
      const ts = isoAt(200 - i)
      const examTitle = i === 105 ? 'TOPIK II Đặc Biệt 105' : `Đề thi số ${i}`
      await database.execute(
        `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
         VALUES (?, ?, 1, 'sc1', 50, 100, 3600, ?, NULL, ?, ?, '[]', '{}')`,
        [`v${i}`, `e${i}`, ts, JSON.stringify({ code: `E${i}`, title: examTitle }), JSON.stringify({ code: 'topik2', name: 'TOPIK II' })],
      )
      const storyTitle = i === 105 ? 'Truyện Đảo Jeju 105' : `Truyện ngắn ${i}`
      await database.execute(
        `INSERT INTO stories (id, title, description, is_learnable, is_completed, first_published_at, updated_at)
         VALUES (?, ?, 'Mô tả', 1, 1, ?, ?)`,
        [`st${i}`, storyTitle, ts, ts],
      )
    }

    const snapshot = await readPaletteSnapshot(database)
    expect(filterPaletteEntries(snapshot.cards, 'so co la 405', (card) => card.searchText, 6)).toEqual([
      expect.objectContaining({ id: 'c405', firstText: '초콜릿-đặc-biệt-405' }),
    ])
    expect(filterPaletteEntries(snapshot.exams, 'dac biet 105', (exam) => exam.searchText, 4)).toEqual([
      expect.objectContaining({ examId: 'e105', title: 'TOPIK II Đặc Biệt 105' }),
    ])
    expect(filterPaletteEntries(snapshot.stories, 'jeju 105', (story) => story.searchText, 4)).toEqual([
      expect.objectContaining({ id: 'st105', title: 'Truyện Đảo Jeju 105' }),
    ])
  })

  it('finds ebooks by Korean and localized keywords and never repeats the title in the subtitle', () => {
    const entries = buildPaletteEbookEntries(
      [
        { id: 'eb1', title: 'Tiếng Hàn tổng hợp — Sơ cấp 2', seriesTitle: 'Tiếng Hàn tổng hợp', level: 'Sơ cấp 2', chapterCount: 16 },
        { id: 'eb2', title: 'TOPIK I', seriesTitle: 'Luyện thi', level: 'Sơ cấp 1' },
      ],
      'Textbooks 교재',
    )
    expect(entries.map((entry) => entry.subtitle)).toEqual(['', 'Luyện thi · Sơ cấp 1'])
    expect(entries.map((entry) => entry.chapterCount)).toEqual([16, null])
    for (const query of ['교재', '책', 'sach', 'giáo trình', 'textbooks']) {
      expect(filterPaletteEntries(entries, query, (entry) => entry.searchText, 5).map((entry) => entry.id)).toEqual(['eb1', 'eb2'])
    }
    expect(paletteEbookSubtitle('Sơ cấp 1', 'Tiếng Hàn tổng hợp', 'Sơ cấp 1')).toBe('Tiếng Hàn tổng hợp')
  })

  it('passes extra ebook keywords from the caller into the local snapshot', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const now = '2026-12-13T00:00:00.000Z'
    await database.execute(
      `INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at)
       VALUES ('eb1', 'ser1', 'book-1', 'Book One', NULL, 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', ?, ?)`,
      [now, now],
    )
    const snapshot = await readPaletteSnapshot(database, { ebookKeywords: 'Lehrbuch' })
    expect(filterPaletteEntries(snapshot.ebooks, 'lehrbuch', (entry) => entry.searchText, 5).map((entry) => entry.id)).toEqual(['eb1'])
  })
})

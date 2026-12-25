import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import {
  addEbookToLibrary,
  isEbookDownloadedOnDevice,
  markEbookBlockChecked,
  readEbookChapterBundle,
  readEbookDetail,
  readEbookLocalRevisionIds,
  readEbookShelf,
  removeEbookFromLibrary,
  saveEbookAnswer,
  saveEbookReadingAnchor,
  tombstoneEbookBlockAnswers,
} from './ebook-repository'

const SAMPLE_DOCUMENT: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  pages: [
    {
      pageId: 'u1-p01',
      pageOrder: 1,
      pageLabel: '31',
      pageKind: 'chapter-opener',
      blocks: [{ blockId: 'u1-b01', kind: 'section-heading', payload: { title: '소개', level: 1 } }],
    },
  ],
}

const SAMPLE_TRANSLATIONS_VI: Readonly<Record<string, string>> = {
  'u1.title': 'Giới thiệu',
}

function createSeededDb(): SqliteTestDatabase {
  const db = new SqliteTestDatabase(localSchemaSql())
  db.raw.exec(`
    INSERT INTO languages (id, code, name, native_name, text_direction) VALUES
      ('2', 'vi', 'Vietnamese', 'Tiếng Việt', 'ltr'),
      ('5', 'ko', 'Korean', '한국어', 'ltr');
    INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES
      ('series-1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình sơ cấp đến trung cấp', 5, 1, '2026-12-10T00:00:00.000Z');
    INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
      ('book-1', 'series-1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_translation_languages (id, ebook_id, language_id, position, updated_at) VALUES
      ('book-1:2', 'book-1', 2, 1, '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, estimated_size_bytes, published_at, updated_at) VALUES
      ('ch-1', 'book-1', 1, 'Bài 1: Giới thiệu', '31–50', 'rev-1', 42000, '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status, updated_at) VALUES
      ('tr-1', 'book-1', 'ch-1', 'track-01', 'Track 01', NULL, NULL, 'pending', '2026-12-10T00:00:00.000Z'),
      ('tr-2', 'book-1', 'ch-1', 'track-02', 'Track 02', 'asset-audio-2', 5200, 'ready', '2026-12-10T00:00:00.000Z');
  `)
  db.raw
    .prepare(
      `INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, media_asset_ids, content_hash, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run('rev-1', 'ch-1', 'book-1', 1, 'korean-general/book-1', 1, JSON.stringify(SAMPLE_DOCUMENT), '[]', 'hash-1', '2026-12-10T00:00:00.000Z')
  db.raw
    .prepare(
      `INSERT INTO ebook_chapter_translation_revisions (id, revision_id, chapter_id, ebook_id, language_id, translations_json, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run('tr-rev-1', 'rev-1', 'ch-1', 'book-1', 2, JSON.stringify(SAMPLE_TRANSLATIONS_VI), '2026-12-10T00:00:00.000Z')
  return db
}

describe('ebook-repository', () => {
  it('reads shelf, detail, and toggles library membership cleanly inside transactions', async () => {
    const db = createSeededDb()
    const shelfBefore = await readEbookShelf(db)
    expect(shelfBefore.series).toHaveLength(1)
    expect(shelfBefore.books).toHaveLength(1)
    expect(shelfBefore.books[0]?.inLibrary).toBe(false)

    await addEbookToLibrary(db, 'user-1', 'book-1', '2026-12-15T01:00:00.000Z')
    const detailIn = await readEbookDetail(db, 'book-1')
    expect(detailIn?.ebook.inLibrary).toBe(true)
    expect(detailIn?.translationLanguages[0]?.code).toBe('vi')
    expect(detailIn?.chapters[0]?.pageLabelRange).toBe('31–50')

    await removeEbookFromLibrary(db, 'book-1', '2026-12-15T02:00:00.000Z')
    const detailOut = await readEbookDetail(db, 'book-1')
    expect(detailOut?.ebook.inLibrary).toBe(false)

    await addEbookToLibrary(db, 'user-1', 'book-1', '2026-12-15T03:00:00.000Z')
    const detailReAdded = await readEbookDetail(db, 'book-1')
    expect(detailReAdded?.ebook.inLibrary).toBe(true)
  })

  it('reads the document of a chapter once, then answers the shelf and the detail without it', async () => {
    const db = createSeededDb()
    const getAll = db.getAll.bind(db)
    const documentReads: unknown[][] = []
    const watched = Object.assign(db, {
      getAll: (sql: string, parameters?: unknown[]) => {
        if (sql.includes('document_json')) documentReads.push(parameters ?? [])
        return getAll(sql, parameters)
      },
    })

    await readEbookShelf(watched)
    const afterFirstRead = documentReads.length
    await readEbookShelf(watched)
    await readEbookDetail(watched, 'book-1')

    expect(afterFirstRead).toBeLessThanOrEqual(1)
    expect(documentReads).toHaveLength(afterFirstRead)
  })

  it('treats library membership and the chapters synced on this device as separate facts', async () => {
    const db = createSeededDb()
    expect(await isEbookDownloadedOnDevice(db, 'book-1')).toBe(true)
    db.raw.exec(`INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, published_revision_id, published_at, updated_at) VALUES
      ('ch-2', 'book-1', 2, 'Bài 2', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')`)
    await addEbookToLibrary(db, 'user-1', 'book-1', '2026-12-15T01:00:00.000Z')
    expect(await isEbookDownloadedOnDevice(db, 'book-1')).toBe(false)
    expect(await isEbookDownloadedOnDevice(db, 'missing-book')).toBe(false)
  })

  it('marks shelf and detail books downloaded only when every published revision is on the device, not by library row', async () => {
    const db = createSeededDb()
    await addEbookToLibrary(db, 'user-1', 'book-1', '2026-12-15T01:00:00.000Z')
    expect((await readEbookShelf(db)).books[0]).toMatchObject({ inLibrary: true, downloadedOnDevice: true })

    db.raw.exec(`INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, published_revision_id, published_at, updated_at) VALUES
      ('ch-2', 'book-1', 2, 'Bài 2', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')`)
    expect((await readEbookShelf(db)).books[0]).toMatchObject({ inLibrary: true, downloadedOnDevice: false })
    expect((await readEbookDetail(db, 'book-1'))?.ebook.downloadedOnDevice).toBe(false)
  })

  it('never resumes at a chapter that is no longer in the visible catalogue and caps unfinished books at 99 %', async () => {
    const db = createSeededDb()
    db.raw.exec(`
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, published_revision_id, published_at, updated_at) VALUES
        ('ch-2', 'book-1', 2, 'Bài 2', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
        ('user-1:book-1', 'user-1', 'book-1', 'ch-gone', 'p1', 'b1', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'book-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 5, 100, '2026-12-13T10:00:00.000Z', '2026-12-13T10:00:00.000Z', '2026-12-13T10:00:00.000Z'),
        ('user-1:ch-2', 'user-1', 'book-1', 'ch-2', 'rev-2', 'p1', 'b1', 0, 5, 99, '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z');
    `)
    expect((await readEbookShelf(db)).books[0]).toMatchObject({ lastChapterId: 'ch-2', lastReadAt: '2026-12-14T10:00:00.000Z', completionPct: 99 })
    expect((await readEbookDetail(db, 'book-1'))?.ebook).toMatchObject({ lastChapterId: 'ch-2', lastReadAt: '2026-12-14T10:00:00.000Z', completionPct: 99 })

    db.raw.exec(`DELETE FROM user_ebook_chapter_progress`)
    expect((await readEbookShelf(db)).books[0]).toMatchObject({ lastChapterId: null, completionPct: 0 })
  })

  it('reads the chapter id and the read time of the resume point from the same surviving event', async () => {
    const db = createSeededDb()
    db.raw.exec(`
      INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
        ('user-1:book-1', 'user-1', 'book-1', 'ch-hidden', 'p1', 'b1', '2026-12-16T10:00:00.000Z', '2026-12-16T10:00:00.000Z', '2026-12-16T10:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'book-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 5, 40, '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z');
    `)
    const expected = { lastChapterId: 'ch-1', lastReadAt: '2026-12-14T10:00:00.000Z' }
    expect((await readEbookShelf(db)).books[0]).toMatchObject(expected)
    expect((await readEbookDetail(db, 'book-1'))?.ebook).toMatchObject(expected)
  })

  it('exposes per-chapter state and the revisions held on the device so a newer online catalogue can be checked', async () => {
    const db = createSeededDb()
    db.raw.exec(`
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, published_revision_id, published_at, updated_at) VALUES
        ('ch-2', 'book-1', 2, 'Bài 2', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'book-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 5, 100, '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z');
    `)
    const shelf = await readEbookShelf(db)
    expect(shelf.chapters).toEqual([
      { id: 'ch-1', ebookId: 'book-1', publishedRevisionId: 'rev-1', completionPct: 100, exerciseChecked: 0, exerciseTotal: 0 },
      { id: 'ch-2', ebookId: 'book-1', publishedRevisionId: 'rev-2', completionPct: 0, exerciseChecked: 0, exerciseTotal: 0 },
    ])
    expect([...shelf.localRevisionIds]).toEqual(['rev-1'])
    expect([...(await readEbookLocalRevisionIds(db, 'book-1'))]).toEqual(['rev-1'])
    expect([...(await readEbookLocalRevisionIds(db, 'other-book'))]).toEqual([])
  })

  it('handles rapid concurrent saveEbookAnswer calls for the same key without duplicate-PK failure and keeps final value', async () => {
    const db = createSeededDb()
    await Promise.all([
      saveEbookAnswer(db, {
        userId: 'user-1',
        ebookId: 'book-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        exerciseVersion: 1,
        blockId: 'blk-fill',
        itemId: 'item-1',
        value: { kind: 'text', value: '한' },
        isChecked: false,
        isCorrect: null,
        now: '2026-12-15T04:00:01.000Z',
      }),
      saveEbookAnswer(db, {
        userId: 'user-1',
        ebookId: 'book-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        exerciseVersion: 1,
        blockId: 'blk-fill',
        itemId: 'item-1',
        value: { kind: 'text', value: '한국' },
        isChecked: false,
        isCorrect: null,
        now: '2026-12-15T04:00:02.000Z',
      }),
      saveEbookAnswer(db, {
        userId: 'user-1',
        ebookId: 'book-1',
        chapterId: 'ch-1',
        revisionId: 'rev-1',
        exerciseVersion: 1,
        blockId: 'blk-fill',
        itemId: 'item-1',
        value: { kind: 'text', value: '한국어' },
        isChecked: false,
        isCorrect: null,
        now: '2026-12-15T04:00:03.000Z',
      }),
    ])

    const row = await db.getOptional<{ answer_json: string }>(
      'SELECT answer_json FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:blk-fill:item-1:1'],
    )
    expect(JSON.parse(row?.answer_json ?? '{}')).toEqual({ kind: 'text', value: '한국어' })
  })

  it('persists is_correct per item on check without mutating historical exercise_version rows, and tombstones on reset', async () => {
    const db = createSeededDb()
    await saveEbookAnswer(db, {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-0',
      exerciseVersion: 1,
      blockId: 'u1-b22-rchoice',
      itemId: 'u1-rc-1',
      value: { kind: 'choice', optionIds: ['u1-rco-1o'] },
      isChecked: false,
      isCorrect: null,
      now: '2026-12-15T03:00:00.000Z',
    })
    await saveEbookAnswer(db, {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      exerciseVersion: 2,
      blockId: 'u1-b22-rchoice',
      itemId: 'u1-rc-1',
      value: { kind: 'choice', optionIds: ['u1-rco-1x'] },
      isChecked: false,
      isCorrect: null,
      now: '2026-12-15T04:00:00.000Z',
    })
    await saveEbookAnswer(db, {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      exerciseVersion: 2,
      blockId: 'u1-b22-rchoice',
      itemId: 'u1-rc-2',
      value: { kind: 'choice', optionIds: ['u1-rco-2x'] },
      isChecked: false,
      isCorrect: null,
      now: '2026-12-15T04:00:01.000Z',
    })

    await markEbookBlockChecked(db, {
      chapterId: 'ch-1',
      blockId: 'u1-b22-rchoice',
      exerciseVersion: 2,
      itemGrades: [
        { itemId: 'u1-rc-1', isCorrect: true },
        { itemId: 'u1-rc-2', isCorrect: false },
      ],
      now: '2026-12-15T04:01:00.000Z',
    })

    const v1Row = await db.getOptional<{ is_checked: number; is_correct: number | null }>(
      'SELECT is_checked, is_correct FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:u1-b22-rchoice:u1-rc-1:1'],
    )
    expect(v1Row).toEqual({ is_checked: 0, is_correct: null })

    const v2Right = await db.getOptional<{ is_checked: number; is_correct: number | null }>(
      'SELECT is_checked, is_correct FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:u1-b22-rchoice:u1-rc-1:2'],
    )
    expect(v2Right).toEqual({ is_checked: 1, is_correct: 1 })

    const v2Wrong = await db.getOptional<{ is_checked: number; is_correct: number | null }>(
      'SELECT is_checked, is_correct FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:u1-b22-rchoice:u1-rc-2:2'],
    )
    expect(v2Wrong).toEqual({ is_checked: 1, is_correct: 0 })

    await saveEbookReadingAnchor(db, {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      pageId: 'u1-p02-vocab',
      blockId: 'u1-b06-vgrid1',
      charOffset: 12,
      blockPosition: 5,
      completionPct: 45,
      now: '2026-12-15T04:02:00.000Z',
    })

    const loaded = await readEbookChapterBundle(db, 'book-1', 'ch-1')
    expect(loaded?.bundle.audioTracks).toHaveLength(2)
    expect(loaded?.bundle.chapterProgress?.completionPct).toBe(45)

    const seed = { userId: 'user-1', ebookId: 'book-1', revisionId: 'rev-9', exerciseVersion: 2 }
    await tombstoneEbookBlockAnswers(db, 'ch-1', 'u1-b22-rchoice', '2026-12-15T04:05:00.000Z', [
      { ...seed, itemId: 'u1-rc-1', value: { kind: 'choice', optionIds: ['u1-rco-1x'] } },
    ])
    const rows = await db.getAll<{ id: string; deleted_at: string | null; revision_id: string }>(
      'SELECT id, deleted_at, revision_id FROM user_ebook_answers ORDER BY id',
    )
    expect(rows).toEqual([
      { id: 'user-1:ch-1:u1-b22-rchoice:u1-rc-1:1', deleted_at: null, revision_id: 'rev-0' },
      { id: 'user-1:ch-1:u1-b22-rchoice:u1-rc-1:2', deleted_at: '2026-12-15T04:05:00.000Z', revision_id: 'rev-1' },
      { id: 'user-1:ch-1:u1-b22-rchoice:u1-rc-2:2', deleted_at: null, revision_id: 'rev-1' },
    ])
  })

  it('never lets an older answer event overwrite a newer one on this device; on a tie the reset wins', async () => {
    const db = createSeededDb()
    const base = {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      exerciseVersion: 1,
      blockId: 'u1-b22-rchoice',
      itemId: 'u1-rc-1',
      isChecked: false,
      isCorrect: null,
    }
    await saveEbookAnswer(db, { ...base, value: { kind: 'choice', optionIds: ['new'] }, now: '2026-12-15T05:00:00.000Z' })
    await saveEbookAnswer(db, { ...base, value: { kind: 'choice', optionIds: ['old'] }, now: '2026-12-15T04:00:00.000Z' })
    const afterStale = await db.getOptional<{ answer_json: string }>('SELECT answer_json FROM user_ebook_answers')
    expect(afterStale?.answer_json).toContain('new')

    await tombstoneEbookBlockAnswers(db, 'ch-1', 'u1-b22-rchoice', '2026-12-15T05:00:00.000Z', [
      { userId: 'user-1', ebookId: 'book-1', revisionId: 'rev-1', itemId: 'u1-rc-1', exerciseVersion: 1, value: { kind: 'choice', optionIds: ['new'] } },
    ])
    await saveEbookAnswer(db, { ...base, value: { kind: 'choice', optionIds: ['tie'] }, now: '2026-12-15T05:00:00.000Z' })
    const afterTie = await db.getOptional<{ deleted_at: string | null }>('SELECT deleted_at FROM user_ebook_answers')
    expect(afterTie?.deleted_at).toBe('2026-12-15T05:00:00.000Z')
  })

  it('moves an older device tombstone forward when a later reset falls back to the device', async () => {
    const db = createSeededDb()
    const seed = {
      userId: 'user-1',
      ebookId: 'book-1',
      revisionId: 'rev-1',
      itemId: 'u1-rc-1',
      exerciseVersion: 1,
      value: { kind: 'choice' as const, optionIds: ['first'] },
    }
    await tombstoneEbookBlockAnswers(db, 'ch-1', 'u1-b22-rchoice', '2026-12-15T05:00:01.000Z', [seed])
    await tombstoneEbookBlockAnswers(db, 'ch-1', 'u1-b22-rchoice', '2026-12-15T05:00:03.000Z', [
      { ...seed, revisionId: 'rev-2', value: { kind: 'choice', optionIds: ['online-second'] } },
    ])
    const rows = await db.getAll<{ deleted_at: string | null; client_event_at: string; revision_id: string; answer_json: string }>(
      'SELECT deleted_at, client_event_at, revision_id, answer_json FROM user_ebook_answers',
    )
    expect(rows).toEqual([
      {
        deleted_at: '2026-12-15T05:00:03.000Z',
        client_event_at: '2026-12-15T05:00:03.000Z',
        revision_id: 'rev-1',
        answer_json: JSON.stringify({ kind: 'choice', optionIds: ['first'] }),
      },
    ])

    await tombstoneEbookBlockAnswers(db, 'ch-1', 'u1-b22-rchoice', '2026-12-15T05:00:02.000Z', [seed])
    const afterOlder = await db.getOptional<{ deleted_at: string | null }>('SELECT deleted_at FROM user_ebook_answers')
    expect(afterOlder?.deleted_at).toBe('2026-12-15T05:00:03.000Z')
  })

  it('upserts missing rows on markEbookBlockChecked and tombstoneEbookBlockAnswers for online-only snapshots', async () => {
    const db = createSeededDb()
    await markEbookBlockChecked(db, {
      userId: 'user-1',
      ebookId: 'book-1',
      chapterId: 'ch-1',
      revisionId: 'rev-1',
      blockId: 'blk-online',
      exerciseVersion: 1,
      itemGrades: [
        { itemId: 'item-1', isCorrect: true, value: { kind: 'choice', optionIds: ['opt-o'] } },
      ],
      now: '2026-12-15T05:00:00.000Z',
    })

    const checkedRow = await db.getOptional<{ is_checked: number; is_correct: number | null; answer_json: string }>(
      'SELECT is_checked, is_correct, answer_json FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:blk-online:item-1:1'],
    )
    expect(checkedRow).toEqual({
      is_checked: 1,
      is_correct: 1,
      answer_json: JSON.stringify({ kind: 'choice', optionIds: ['opt-o'] }),
    })

    await tombstoneEbookBlockAnswers(db, 'ch-1', 'blk-online-only-reset', '2026-12-15T05:05:00.000Z', [
      {
        userId: 'user-1',
        ebookId: 'book-1',
        revisionId: 'rev-1',
        itemId: 'item-2',
        exerciseVersion: 1,
        value: { kind: 'choice', optionIds: ['opt-x'] },
      },
    ])

    const tombstoned = await db.getOptional<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM user_ebook_answers WHERE id = ?',
      ['user-1:ch-1:blk-online-only-reset:item-2:1'],
    )
    expect(tombstoned?.deleted_at).toBe('2026-12-15T05:05:00.000Z')
  })
})

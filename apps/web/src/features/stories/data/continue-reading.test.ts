import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { readContinueReading } from './continue-reading'

const USER = '00000000-0000-4000-8000-0000000000bb'

function insert(database: SqliteTestDatabase, table: string, row: Record<string, string | number | null>) {
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row))
}

function story(database: SqliteTestDatabase, id: string, title: string, chapters: number) {
  insert(database, 'stories', {
    id, title, description: '', cover_asset_id: null, text_language_id: 6, level_tag_id: 'lv',
    is_learnable: 0, is_completed: 0, first_published_at: '2026-12-01T00:00:00.000Z', updated_at: null,
  })
  for (let position = 1; position <= chapters; position += 1) {
    insert(database, 'story_chapters', { id: `${id}-c${position}`, story_id: id, position: position * 10, title: `${position}`, word_count: 1, first_published_at: null, updated_at: null })
  }
}

function library(database: SqliteTestDatabase, storyId: string, deletedAt: string | null = null) {
  insert(database, 'user_story_library', { id: `lib-${storyId}`, user_id: USER, story_id: storyId, added_at: '2026-12-01T00:00:00.000Z', deleted_at: deletedAt, created_at: null, updated_at: null })
}

function progress(database: SqliteTestDatabase, storyId: string, chapterId: string | null, readIds: string[], updatedAt: string, ratio = 0.5) {
  insert(database, 'user_story_progress', {
    id: `p-${storyId}`, user_id: USER, story_id: storyId, chapter_id: chapterId, paragraph_id: null, char_offset: 0, paragraph_position: null, ratio, read_chapter_ids: JSON.stringify(readIds), read_at: updatedAt,
    created_at: updatedAt, updated_at: updatedAt,
  })
}

describe('readContinueReading (local SQLite, works offline)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    insert(database, 'languages', { id: '6', code: 'ko', iso639_3: 'kor', iso639_1: 'ko', name: 'Korean', native_name: 'Korean', locale: 'ko', sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'content_tags', { id: 'lv', kind: 'level', slug: 'a2', name: 'Sơ cấp 2', sort_order: 1 })
    story(database, 'old', '노란 우산', 2)
    story(database, 'new', '벚꽃이 필 때', 12)
    story(database, 'gone', '세 번째 문', 3)
    story(database, 'unread', '바다', 3)
  })

  it('lists the library stories with a position, most recently read first, with their place and level', async () => {
    library(database, 'old')
    library(database, 'new')
    library(database, 'unread')
    progress(database, 'old', 'old-c2', ['old-c1', 'old-c2'], '2026-12-02T00:00:00.000Z', 1)
    progress(database, 'new', 'new-c3', ['new-c1', 'new-c2'], '2026-12-08T00:00:00.000Z', 1)
    progress(database, 'unread', null, [], '2026-12-09T00:00:00.000Z')
    const stories = await readContinueReading(database)
    expect(stories.map((item) => [item.storyId, item.chapterId, item.chapterNumber, item.chapterCount, item.percent, item.isFinished, item.level, item.titleLang])).toEqual([
      ['new', 'new-c3', 3, 12, 25, false, 'Sơ cấp 2', 'ko'],
      ['old', 'old-c2', 2, 2, 100, true, 'Sơ cấp 2', 'ko'],
    ])
    expect(stories.map((item) => item.readAt)).toEqual(['2026-12-08T00:00:00.000Z', '2026-12-02T00:00:00.000Z'])
  })

  it('leaves out a story removed from the library, and is empty when nothing was opened', async () => {
    expect(await readContinueReading(database)).toEqual([])
    library(database, 'gone', '2026-12-05T00:00:00.000Z')
    progress(database, 'gone', 'gone-c1', [], '2026-12-06T00:00:00.000Z')
    expect(await readContinueReading(database)).toEqual([])
  })

  it('reads at most the limit', async () => {
    library(database, 'old')
    library(database, 'new')
    progress(database, 'old', 'old-c1', [], '2026-12-02T00:00:00.000Z')
    progress(database, 'new', 'new-c1', [], '2026-12-08T00:00:00.000Z')
    expect((await readContinueReading(database, 1)).map((item) => item.storyId)).toEqual(['new'])
  })
})

import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { isChapterLiked, setChapterLiked } from './chapter-likes'

const USER = '00000000-0000-4000-8000-0000000000bb'
const CHAPTER = { storyId: 's1', chapterId: 'c1' }

describe('chapter likes (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  const rows = () => database.getAll<{ deleted_at: string | null; updated_at: string }>('SELECT deleted_at, updated_at FROM story_chapter_likes')

  it('likes, withdraws and restores on one row (STY-20)', async () => {
    expect(await isChapterLiked(database, 'c1')).toBe(false)
    await setChapterLiked(database, USER, CHAPTER, true, '2026-12-07T01:00:00.000Z')
    expect(await isChapterLiked(database, 'c1')).toBe(true)
    await setChapterLiked(database, USER, CHAPTER, false, '2026-12-07T02:00:00.000Z')
    expect(await rows()).toEqual([{ deleted_at: '2026-12-07T02:00:00.000Z', updated_at: '2026-12-07T02:00:00.000Z' }])
    await setChapterLiked(database, USER, CHAPTER, true, '2026-12-07T03:00:00.000Z')
    expect(await rows()).toEqual([{ deleted_at: null, updated_at: '2026-12-07T03:00:00.000Z' }])
  })

  it('writes nothing when the chapter is already in that state', async () => {
    await setChapterLiked(database, USER, CHAPTER, false)
    expect(await rows()).toEqual([])
    await setChapterLiked(database, USER, CHAPTER, true, '2026-12-07T01:00:00.000Z')
    await setChapterLiked(database, USER, CHAPTER, true, '2026-12-07T05:00:00.000Z')
    expect(await rows()).toEqual([{ deleted_at: null, updated_at: '2026-12-07T01:00:00.000Z' }])
  })
})

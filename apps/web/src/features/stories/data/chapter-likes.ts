import { execute, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { insertChapterLike, selectChapterLike, updateChapterLike } from './statements'

type Reader = Pick<SqlExecutor, 'getOptional'>
type Writer = Pick<SqlExecutor, 'getOptional' | 'execute'>

export const CHAPTER_LIKE_TABLES = ['story_chapter_likes'] as const

export async function isChapterLiked(database: Reader, chapterId: string): Promise<boolean> {
  const row = await queryOptional(database, selectChapterLike, [chapterId])
  return row !== null && row.deleted_at === null
}

export interface ChapterRef {
  storyId: string
  chapterId: string
}

export async function setChapterLiked(database: Writer, userId: string, chapter: ChapterRef, liked: boolean, now: string = new Date().toISOString()): Promise<void> {
  const row = await queryOptional(database, selectChapterLike, [chapter.chapterId])
  if (row === null) {
    if (liked) await execute(database, insertChapterLike, [newId(), userId, chapter.storyId, chapter.chapterId, now])
    return
  }
  if ((row.deleted_at === null) === liked) return
  await execute(database, updateChapterLike, [row.id, liked ? null : now, now])
}

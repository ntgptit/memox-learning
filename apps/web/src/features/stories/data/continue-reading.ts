import { queryAll, type SqlReader } from '@/infrastructure/powersync/sql-statement'

import { toContinueReading, type ContinueReadingStory } from '../domain/continue-reading'
import { selectContinueReading } from './statements'

export const CONTINUE_READING_TABLES = ['stories', 'story_chapters', 'user_story_library', 'user_story_progress', 'content_tags', 'languages'] as const

export const CONTINUE_READING_LIMIT = 6

export async function readContinueReading(database: SqlReader, limit: number = CONTINUE_READING_LIMIT): Promise<ContinueReadingStory[]> {
  const rows = await queryAll(database, selectContinueReading, [limit])
  return rows.map(toContinueReading)
}

import { isIllustrationKey } from '@/shared/lib/illustration-key'

import { parseReadChapterIds } from './reading-position'

export interface ContinueReadingRow {
  story_id: string
  title: string
  cover_asset_id?: string | null
  illustration_key: number | null
  text_language_code: string | null
  level_name: string | null
  chapter_id: string
  ratio: number | null
  read_chapter_ids: unknown
  chapter_number: number
  chapter_count: number
  last_chapter_id: string | null
  read_at?: string | null
}

export interface ContinueReadingStory {
  storyId: string
  title: string
  coverAssetId?: string | null
  illustrationKey: number | null
  titleLang: string
  level: string | null
  chapterId: string
  chapterNumber: number
  chapterCount: number
  percent: number
  isFinished: boolean
  readAt?: string
}

export function toContinueReading(row: ContinueReadingRow): ContinueReadingStory {
  const count = Number(row.chapter_count) || 0
  const number = Math.min(Number(row.chapter_number) || 0, count)
  const read = parseReadChapterIds(row.read_chapter_ids)
  const isFinished = row.last_chapter_id !== null && read.includes(row.last_chapter_id)
  const ratio = read.includes(row.chapter_id) ? 1 : Math.min(1, Math.max(0, Number(row.ratio) || 0))
  const share = count === 0 || number === 0 ? 0 : Math.round((100 * (number - 1 + ratio)) / count)
  return {
    storyId: row.story_id,
    title: row.title,
    coverAssetId: row.cover_asset_id ?? null,
    illustrationKey: isIllustrationKey(row.illustration_key) ? row.illustration_key : null,
    titleLang: row.text_language_code ?? '',
    level: row.level_name === null || row.level_name === '' ? null : row.level_name,
    chapterId: row.chapter_id,
    chapterNumber: number,
    chapterCount: count,
    percent: isFinished ? 100 : Math.min(99, share),
    isFinished,
    ...(row.read_at === undefined || row.read_at === null ? {} : { readAt: row.read_at }),
  }
}

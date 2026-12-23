import { isStartPlace, type ChapterPlaces, type ReadingPosition } from './reading-position'
import type { StorySummary } from './story-catalogue'

export interface ChapterLink {
  id: string
  position: number
  title: string
  firstPublishedAt: string | null
}

export interface ChapterPlace<T extends ChapterLink> {
  number: number
  current: T | null
  previous: T | null
  next: T | null
}

export function chapterPlace<T extends ChapterLink>(chapters: readonly T[], chapterId: string): ChapterPlace<T> {
  const ordered = [...chapters].sort((a, b) => a.position - b.position)
  const index = ordered.findIndex((chapter) => chapter.id === chapterId)
  if (index < 0) return { number: 0, current: null, previous: null, next: null }
  return { number: index + 1, current: ordered[index] ?? null, previous: ordered[index - 1] ?? null, next: ordered[index + 1] ?? null }
}

export const NEW_CHAPTER_DAYS = 7

export type ChapterState = 'read' | 'current' | 'new' | 'unread'

export function chapterState(chapter: ChapterLink, position: ReadingPosition, now: Date, places: ChapterPlaces): ChapterState {
  if (position.readChapterIds.includes(chapter.id)) return 'read'
  if ((position.chapterId === chapter.id && !isStartPlace(position)) || places[chapter.id] !== undefined) return 'current'
  if (chapter.firstPublishedAt === null) return 'unread'
  const ageMs = now.getTime() - new Date(chapter.firstPublishedAt).getTime()
  return ageMs >= 0 && ageMs <= NEW_CHAPTER_DAYS * 86_400_000 ? 'new' : 'unread'
}

export function readingStories(stories: readonly StorySummary[], readingIds: readonly string[]): StorySummary[] {
  const byId = new Map(stories.map((story) => [story.id, story]))
  const row: StorySummary[] = []
  for (const id of readingIds) {
    const story = byId.get(id)
    if (story !== undefined) row.push(story)
  }
  return row
}

export function libraryStories(stories: readonly StorySummary[]): StorySummary[] {
  return stories.filter((story) => story.inLibrary)
}

export function imageAssetIdsOf(blocks: readonly { kind: string; assetId?: string }[]): string[] {
  const ids = new Set<string>()
  for (const block of blocks) {
    if (block.kind === 'image' && block.assetId !== undefined) ids.add(block.assetId)
  }
  return [...ids]
}

export const HOME_READING_LIMIT = 6

export interface HomeReadingStoryLike {
  storyId: string
  readAt?: string
}

export interface HomeReadingEbookLike {
  ebookId: string
  readAt?: string
}

export type HomeReadingItem<S extends HomeReadingStoryLike, E extends HomeReadingEbookLike> =
  | { kind: 'story'; id: string; readAt: string; story: S }
  | { kind: 'ebook'; id: string; readAt: string; ebook: E }

function readAtMs(readAt: string): number {
  if (readAt === '') return 0
  const parsed = Date.parse(readAt)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function mergeReadingItems<S extends HomeReadingStoryLike, E extends HomeReadingEbookLike>(
  stories: readonly S[],
  ebooks: readonly E[],
  limit: number = HOME_READING_LIMIT,
): HomeReadingItem<S, E>[] {
  const items: HomeReadingItem<S, E>[] = [
    ...stories.map((story) => ({ kind: 'story' as const, id: story.storyId, readAt: story.readAt ?? '', story })),
    ...ebooks.map((ebook) => ({ kind: 'ebook' as const, id: ebook.ebookId, readAt: ebook.readAt ?? '', ebook })),
  ]
  const ranked = items.map((item) => ({ item, ms: readAtMs(item.readAt) }))
  ranked.sort((a, b) => b.ms - a.ms || a.item.id.localeCompare(b.item.id) || a.item.kind.localeCompare(b.item.kind))
  return ranked.slice(0, Math.max(0, limit)).map((entry) => entry.item)
}

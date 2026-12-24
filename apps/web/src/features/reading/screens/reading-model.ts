import { groupBooksBySeries, pickStageEbook, type EbookSeriesSummary, type EbookShelfStage, type EbookSummary } from '@/features/ebooks'
import type { StoriesStage, StoryShelfData, StoryShelfItem } from '@/features/stories'

import { countStoryFilters, storyFilterOf, type ReadKind, type ReadSearch } from '../domain/read-search'

export type PartStatus = 'loading' | 'ready' | 'error'

export interface BookShelf {
  id: string
  title: string
  books: EbookSummary[]
}

export type ReadingStage = { kind: 'book'; stage: EbookShelfStage } | { kind: 'story'; stage: StoriesStage } | { kind: 'loading' | 'error' | 'empty' | 'libraryEmpty' | 'noLesson' | 'allRead' }

export interface ReadingModel {
  stage: ReadingStage
  tab: 'discover' | 'library'
  kind: ReadKind | null
  level: string | null
  levels: string[]
  books: { status: PartStatus; shelves: BookShelf[] } | null
  stories: { status: PartStatus; items: StoryShelfItem[] } | null
  notice: 'empty' | 'libraryEmpty' | 'noMatch' | null
}

export interface ReadingSource {
  search: ReadSearch
  books: { status: PartStatus; localReady: boolean; books: readonly EbookSummary[]; series: readonly EbookSeriesSummary[] }
  stories: { status: PartStatus; shelf: StoryShelfData | null }
}

const levelOf = (book: EbookSummary): string => book.level?.trim() ?? ''

function lastReadFirst(books: readonly EbookSummary[]): EbookSummary[] {
  return [...books].sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''))
}

const readTime = (iso: string | null | undefined): number => Date.parse(iso ?? '') || 0

function stageOf({ books, stories }: Pick<ReadingSource, 'books' | 'stories'>): ReadingStage {
  if (books.status === 'loading' || stories.status === 'loading') return { kind: 'loading' }
  const unfinished = books.books.filter((book) => book.completionPct < 100)
  const book = pickStageEbook(unfinished)
  const story = stories.shelf?.stage ?? null
  const bookStage: ReadingStage | null = book === null ? null : { kind: 'book', stage: book }
  const storyStage: ReadingStage | null = story === null ? null : { kind: 'story', stage: story }
  if (book?.kind === 'continue' && story?.kind === 'continue') {
    return readTime(story.readAt) > readTime(book.book.lastReadAt) ? { kind: 'story', stage: story } : { kind: 'book', stage: book }
  }
  if (story?.kind === 'continue') return { kind: 'story', stage: story }
  const invited = bookStage ?? storyStage
  if (invited !== null) return invited
  if (books.status === 'error' || stories.status === 'error') return { kind: 'error' }
  if (books.books.some((item) => item.completionPct >= 100) || (stories.shelf?.total ?? 0) > 0) return { kind: 'allRead' }
  return { kind: books.books.length === 0 ? 'empty' : 'noLesson' }
}

export function buildReadingModel({ search, books, stories }: ReadingSource): ReadingModel {
  const tab = search.tab ?? 'discover'
  const kind = search.kind ?? null
  const withBooks = kind !== 'story'
  const withStories = kind !== 'book'
  const bookLevels = withBooks ? books.books.map(levelOf).filter((level) => level !== '') : []
  const levels = [...new Set([...(withStories ? (stories.shelf?.levels ?? []) : []), ...bookLevels])]
  const booksStatus = tab === 'library' && books.status === 'error' && books.localReady ? 'ready' : books.status
  const settled = (!withBooks || booksStatus === 'ready') && (!withStories || stories.status === 'ready')
  const level = search.level !== undefined && (!settled || levels.includes(search.level)) ? search.level : null

  const saved = lastReadFirst(books.books.filter((book) => book.inLibrary))
  const shownBooks = (tab === 'library' ? saved : books.books).filter((book) => level === null || levelOf(book) === level)
  const allStories = stories.shelf === null ? [] : stories.shelf[tab]
  const shownStories = allStories.filter((story) => level === null || story.level === level)

  const shelves =
    tab === 'library'
      ? shownBooks.length === 0
        ? []
        : [{ id: 'library', title: '', books: shownBooks }]
      : groupBooksBySeries(shownBooks, books.series).map((group) => ({ id: group.seriesId, title: group.title, books: group.books }))

  const nothingShown = (!withBooks || shownBooks.length === 0) && (!withStories || shownStories.length === 0)
  const filtered = level !== null || countStoryFilters(storyFilterOf(search)) > 0
  const offered = stageOf({ books, stories })
  const notice = !settled || !nothingShown || offered.kind === 'empty' ? null : filtered ? 'noMatch' : tab === 'library' ? 'libraryEmpty' : 'empty'

  const holdsLibraryNotice = notice === 'libraryEmpty' && offered.kind === 'error'

  return {
    stage: holdsLibraryNotice ? { kind: 'libraryEmpty' } : offered,
    tab,
    kind,
    level,
    levels,
    books: withBooks ? { status: booksStatus, shelves } : null,
    stories: withStories ? { status: stories.status, items: shownStories } : null,
    notice: holdsLibraryNotice ? null : notice,
  }
}

import { groupBooksBySeries, type EbookSeriesSummary, type EbookSummary } from '@/features/ebooks'
import type { StoryShelfData, StoryShelfItem } from '@/features/stories'

import { countStoryFilters, storyFilterOf, type ReadKind, type ReadSearch } from '../domain/read-search'

export type PartStatus = 'loading' | 'ready' | 'error'

export interface BookShelf {
  id: string
  title: string
  books: EbookSummary[]
}

export interface ReadingModel {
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
  const notice = !settled || !nothingShown ? null : filtered ? 'noMatch' : tab === 'library' ? 'libraryEmpty' : 'empty'

  return {
    tab,
    kind,
    level,
    levels,
    books: withBooks ? { status: booksStatus, shelves } : null,
    stories: withStories ? { status: stories.status, items: shownStories } : null,
    notice,
  }
}

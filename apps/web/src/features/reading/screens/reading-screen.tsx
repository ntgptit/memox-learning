import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo } from 'react'

import { useEbookShelf } from '@/features/ebooks'
import { useStoryShelf } from '@/features/stories'

import { storyFilterOf, type ReadSearch } from '../domain/read-search'
import { ReadingView } from '../ui/reading-view'

import { buildReadingModel } from './reading-model'

export function ReadingScreen() {
  const search = useSearch({ from: '/_app/read' })
  const navigate = useNavigate()
  const filter = useMemo(() => storyFilterOf(search), [search])
  const books = useEbookShelf()
  const stories = useStoryShelf(filter)
  const model = useMemo(
    () =>
      buildReadingModel({
        search,
        books: { status: books.status, localReady: books.localReady, books: books.books, series: books.series },
        stories: { status: stories.status, shelf: stories.shelf },
      }),
    [search, books.status, books.localReady, books.books, books.series, stories.status, stories.shelf],
  )

  return (
    <ReadingView
      model={model}
      search={search}
      storyFilter={filter}
      storyFacets={stories.shelf}
      bookCovers={books.coverUrls}
      onSearchChange={(next: ReadSearch) => void navigate({ to: '/read', search: next, replace: true, resetScroll: false })}
      onRetryBooks={books.retry}
      onRetryStories={stories.retry}
    />
  )
}

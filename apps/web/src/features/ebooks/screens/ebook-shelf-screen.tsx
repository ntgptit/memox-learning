import { useEbookShelf } from '../hooks/use-ebook-shelf'
import { EbookShelfView } from '../ui/ebook-shelf-view'

export function EbookShelfScreen() {
  const shelf = useEbookShelf()

  return (
    <EbookShelfView
      status={shelf.status}
      filter={shelf.filter}
      levelFilter={shelf.levelFilter}
      allBooksCount={shelf.allBooks.length}
      libraryCount={shelf.libraryCount}
      levels={shelf.levels}
      stage={shelf.stage}
      seriesGroups={shelf.seriesGroups}
      coverUrls={shelf.coverUrls}
      onFilterChange={shelf.setFilter}
      onLevelFilterChange={shelf.setLevelFilter}
      onClearFilters={shelf.clearFilters}
      onRetry={shelf.retry}
    />
  )
}

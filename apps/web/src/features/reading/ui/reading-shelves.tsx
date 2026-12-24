import { ChevronRightIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EbookShelfCard } from '@/features/ebooks'
import { StoryShelfLink } from '@/features/stories'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, SectionHeading } from '@/shared/ui'

import { withKind, type ReadKind, type ReadSearch } from '../domain/read-search'
import type { ReadingModel } from '../screens/reading-model'

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-6 large-type:max-sm:grid-cols-1 sm:grid-cols-3 md:gap-x-6 md:gap-y-8 lg:grid-cols-6'
const OVERVIEW_LIMIT = 6

function Shelf({ title, more, children }: { title: string; more: { kind: ReadKind; search: ReadSearch } | null; children: ReactNode }) {
  const t = useT()
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4 md:gap-5">
      <SectionHeading
        id={id}
        title={title}
        more={
          more === null ? undefined : (
            <AppLink
              to="/read"
              search={withKind(more.search, more.kind)}
              aria-label={t('read.seeAllOf', { name: title })}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 text-link type-label hover:underline"
            >
              {t('read.seeAll')}
              <ChevronRightIcon aria-hidden="true" className="size-4" />
            </AppLink>
          )
        }
      />
      <ul aria-label={title} className={GRID}>
        {children}
      </ul>
    </section>
  )
}

export function ShelfSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 md:gap-5">
      <Skeleton className="h-8 w-48" />
      <div className={GRID}>
        {Array.from({ length: OVERVIEW_LIMIT }, (_, index) => (
          <Skeleton key={index} className="aspect-5/7 w-full" />
        ))}
      </div>
    </div>
  )
}

function PartError({ title, body, onRetry }: { title: string; body: string; onRetry: () => void }) {
  const t = useT()
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{body}</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

export interface ReadingShelvesProps {
  model: ReadingModel
  search: ReadSearch
  bookCovers: Readonly<Record<string, string>>
  onRetryBooks: () => void
  onRetryStories: () => void
}

export function BookShelves({ model, search, bookCovers, onRetryBooks }: Omit<ReadingShelvesProps, 'onRetryStories'>) {
  const t = useT()
  if (model.books === null) return null
  if (model.books.status === 'loading') return <ShelfSkeleton />
  if (model.books.status === 'error') return model.stage.kind === 'error' ? null : <PartError title={t('ebooks.shelf.loadError')} body={t('ebooks.shelf.loadErrorBody')} onRetry={onRetryBooks} />
  const overview = model.kind === null
  return model.books.shelves.map((shelf) => (
    <Shelf key={shelf.id} title={shelf.title === '' ? t('nav.ebooks') : shelf.title} more={overview && (model.tab === 'discover' || shelf.books.length > OVERVIEW_LIMIT) ? { kind: 'book', search } : null}>
      {(overview ? shelf.books.slice(0, OVERVIEW_LIMIT) : shelf.books).map((book) => (
        <EbookShelfCard key={book.id} book={book} coverUrl={book.coverMediaId === null ? undefined : bookCovers[book.coverMediaId]} />
      ))}
    </Shelf>
  ))
}

export function StoriesShelf({ model, search, onRetryStories }: Pick<ReadingShelvesProps, 'model' | 'search' | 'onRetryStories'>) {
  const t = useT()
  if (model.stories === null) return null
  if (model.stories.status === 'loading') return <ShelfSkeleton />
  if (model.stories.status === 'error') return model.stage.kind === 'error' ? null : <PartError title={t('story.error.title')} body={t('story.error.body')} onRetry={onRetryStories} />
  if (model.stories.items.length === 0) return null
  const overview = model.kind === null
  return (
    <Shelf title={t('nav.stories')} more={overview && (model.tab === 'discover' || model.stories.items.length > OVERVIEW_LIMIT) ? { kind: 'story', search } : null}>
      {(overview ? model.stories.items.slice(0, OVERVIEW_LIMIT) : model.stories.items).map((story) => (
        <StoryShelfLink key={story.id} story={story} />
      ))}
    </Shelf>
  )
}

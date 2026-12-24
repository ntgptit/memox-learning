import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import { withoutFilters, type ReadSearch } from '../domain/read-search'
import type { ReadingModel } from '../screens/reading-model'

import { ReadingFilterBar, ReadingTabs, type ReadingFilterBarProps } from './reading-filter-bar'
import { BookShelves, StoriesShelf, type ReadingShelvesProps } from './reading-shelves'

export type ReadingViewProps = ReadingFilterBarProps & ReadingShelvesProps

const NOTICE = {
  empty: { title: 'read.emptyTitle', body: 'read.emptyBody', art: 'ST-C-READ-EMPTY' },
  libraryEmpty: { title: 'read.libraryEmptyTitle', body: 'read.libraryEmptyBody', art: 'ST-C-READ-LIBRARY-EMPTY' },
  noMatch: { title: 'read.noMatchTitle', body: 'read.noMatchBody', art: null },
} as const

function Notice({ notice, search, onSearchChange }: { notice: NonNullable<ReadingModel['notice']>; search: ReadSearch; onSearchChange: (search: ReadSearch) => void }) {
  const t = useT()
  const { title, body, art } = NOTICE[notice]
  return (
    <Empty>
      <EmptyHeader>
        {art === null ? null : (
          <EmptyMedia>
            <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION[art]} seed={art} className="size-28" />
          </EmptyMedia>
        )}
        <EmptyTitle>{t(title)}</EmptyTitle>
        <EmptyDescription>{t(body)}</EmptyDescription>
      </EmptyHeader>
      {notice === 'empty' ? null : (
        <EmptyContent>
          {notice === 'noMatch' ? (
            <Button variant="outline" onClick={() => onSearchChange(withoutFilters(search))}>
              {t('read.clearFilters')}
            </Button>
          ) : (
            <AppLink to="/read" className={buttonVariants({ size: 'lg' })}>
              {t('read.browse')}
            </AppLink>
          )}
        </EmptyContent>
      )}
    </Empty>
  )
}

export function ReadingView({ model, search, storyFilter, storyFacets, bookCovers, onSearchChange, onRetryBooks, onRetryStories }: ReadingViewProps) {
  const t = useT()
  const parts = [model.books?.status, model.stories?.status].filter((status) => status !== undefined)
  const busy = parts.includes('loading')
  const launchState = parts.includes('ready') ? 'ready' : busy ? 'loading' : 'error'
  return (
    <div data-slot="reading-page" data-launch-state={launchState} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-8 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-10 md:pb-16">
        {busy ? (
          <p role="status" className="sr-only type-meta">
            {t('common.loading')}
          </p>
        ) : null}
        <header className="flex flex-col gap-4 md:gap-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <h1 className="type-display text-foreground max-md:sr-only">{t('nav.area.read')}</h1>
            <ReadingTabs tab={model.tab} search={search} />
          </div>
          <ReadingFilterBar model={model} search={search} storyFilter={storyFilter} storyFacets={storyFacets} onSearchChange={onSearchChange} />
        </header>
        <div aria-busy={busy} className="flex min-w-0 flex-col gap-10 md:gap-12">
          <BookShelves model={model} search={search} bookCovers={bookCovers} onRetryBooks={onRetryBooks} />
          <StoriesShelf model={model} search={search} onRetryStories={onRetryStories} />
          {model.notice === null ? null : <Notice notice={model.notice} search={search} onSearchChange={onSearchChange} />}
        </div>
      </div>
    </div>
  )
}

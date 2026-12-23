import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { CoverIllustration, ReadHubSwitcher, SectionSurface, StagePageShell } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'
import type { EbookSeriesGroup, EbookShelfFilter } from '../domain/ebook-shelf-model'

import { EbookShelfCard, EbookShelfGrid } from './ebook-shelf-card'
import { EbookShelfDraft } from './ebook-shelf-draft'
import { EbookCatalogueStage, EbookContinueHero, EbookShelfSkeleton } from './ebook-shelf-hero'

const ALL_LEVELS = '__all__'
const OFFLINE_ROW = 5
const BOOK_ILLUSTRATION_KEY = 13

export interface EbookShelfViewProps {
  status: 'loading' | 'ready' | 'error'
  filter: EbookShelfFilter
  levelFilter: string | null
  allBooksCount: number
  libraryCount: number
  levels: readonly string[]
  continueBook: EbookSummary | null
  libraryBooks: readonly EbookSummary[]
  seriesGroups: readonly EbookSeriesGroup[]
  coverUrls: Readonly<Record<string, string>>
  onFilterChange: (next: EbookShelfFilter) => void
  onLevelFilterChange: (next: string | null) => void
  onClearFilters: () => void
  onRetry: () => void
}

function SectionHead({
  id,
  part,
  title,
  hint,
  action,
}: {
  id: string
  part: string
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div data-part={part} className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} data-part={`${part}/h2`} className="type-heading text-foreground">
          {title}
        </h2>
        {hint === undefined ? null : (
          <p data-part={`${part}/meta`} className="text-muted-foreground type-meta">
            {hint}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

function OfflineShelfSection({
  books,
  coverUrls,
  onShowAllOffline,
}: {
  books: readonly EbookSummary[]
  coverUrls: Readonly<Record<string, string>>
  onShowAllOffline: () => void
}) {
  const t = useT()
  return (
    <section aria-labelledby="ebooks-offline-heading" className="flex min-w-0 flex-col gap-4 md:gap-6">
      <SectionHead
        id="ebooks-offline-heading"
        part="sh"
        title={t('ebooks.shelf.downloadedSection')}
        hint={t('ebooks.shelf.downloadedHint')}
        action={
          books.length > OFFLINE_ROW ? (
            <Button type="button" variant="link" onClick={onShowAllOffline} className="shrink-0 px-0">
              {t('ebooks.shelf.filterLibrary', { count: books.length })}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          ) : undefined
        }
      />
      <ul
        data-part="books"
        aria-label={t('ebooks.shelf.downloadedSection')}
        className="-mx-4 flex scrollbar-none gap-4 overflow-x-auto px-4 pt-3 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0 md:pt-2 lg:grid-cols-5"
      >
        {books.map((book, index) => (
          <EbookShelfCard
            key={book.id}
            part={`books/bkw${index === 0 ? '' : `-${index + 1}`}`}
            book={book}
            coverUrl={book.coverMediaId === null ? undefined : coverUrls[book.coverMediaId]}
            className={cn('w-30 large-type:max-md:w-44 shrink-0 md:w-auto', index >= OFFLINE_ROW && 'md:hidden')}
          />
        ))}
      </ul>
    </section>
  )
}

export function EbookShelfView({
  status,
  filter,
  levelFilter,
  allBooksCount,
  libraryCount,
  levels,
  continueBook,
  libraryBooks,
  seriesGroups,
  coverUrls,
  onFilterChange,
  onLevelFilterChange,
  onClearFilters,
  onRetry,
}: EbookShelfViewProps) {
  const t = useT()
  const draft = typeof window === 'undefined' ? null : window.localStorage.getItem('draft.ebooks')
  if (status === 'ready' && allBooksCount > 0 && (draft === 'a' || draft === 'b' || draft === 'c')) {
    return <EbookShelfDraft variant={draft} {...{ status, filter, levelFilter, allBooksCount, libraryCount, levels, continueBook, libraryBooks, seriesGroups, coverUrls, onFilterChange, onLevelFilterChange, onClearFilters, onRetry }} />
  }
  const stageSwitcher = (
    <ReadHubSwitcher active="ebooks" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="pt-2.5 pb-0" />
  )

  if (status === 'error') {
    return (
      <StagePageShell
        launchState="error"
        band={<EbookCatalogueStage totalCount={0} libraryCount={0} header={stageSwitcher} showPills={false} />}
        bodyClassName="pt-6 md:pt-8"
      >
        <SectionSurface className="rounded-4xl p-5 md:p-6">
          <Alert variant="destructive">
            <AlertTitle>{t('ebooks.shelf.loadError')}</AlertTitle>
            <AlertDescription>{t('ebooks.shelf.loadErrorBody')}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                {t('ebooks.shelf.retry')}
              </Button>
            </AlertAction>
          </Alert>
        </SectionSurface>
      </StagePageShell>
    )
  }

  if (status === 'loading') return <EbookShelfSkeleton header={stageSwitcher} />

  if (allBooksCount === 0) {
    return (
      <StagePageShell
        launchState="ready"
        band={<EbookCatalogueStage totalCount={0} libraryCount={0} header={stageSwitcher} showPills={false} />}
        bodyClassName="pt-6 md:pt-10"
      >
        <SectionSurface className="rounded-4xl p-6 md:p-10">
          <Empty className="p-0 md:p-0">
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={BOOK_ILLUSTRATION_KEY} seed="ST-C-EBOOKS-EMPTY" className="size-28" />
              </EmptyMedia>
              <EmptyTitle>{t('ebooks.shelf.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.shelf.emptyBody')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SectionSurface>
      </StagePageShell>
    )
  }

  const showOfflineShelf = libraryCount > 0 && filter === 'all' && levelFilter === null
  const isLibraryEmpty = filter === 'library' && libraryCount === 0

  return (
    <StagePageShell
      launchState="ready"
      band={
        continueBook !== null ? (
          <EbookContinueHero
            book={continueBook}
            coverUrl={continueBook.coverMediaId === null ? undefined : coverUrls[continueBook.coverMediaId]}
            header={stageSwitcher}
          />
        ) : (
          <EbookCatalogueStage totalCount={allBooksCount} libraryCount={libraryCount} header={stageSwitcher} />
        )
      }
      bodyClassName="gap-12 pt-8 md:gap-16 md:pt-12"
    >
      {showOfflineShelf ? (
        <OfflineShelfSection
          books={libraryBooks}
          coverUrls={coverUrls}
          onShowAllOffline={() => onFilterChange('library')}
        />
      ) : null}

      <section aria-labelledby="ebooks-catalogue-heading" className="flex min-w-0 flex-col gap-6 md:gap-8">
        <SectionHead id="ebooks-catalogue-heading" part="sh-2" title={t('ebooks.shelf.catalogueTitle')} />

        <SectionSurface
          radius="lg"
          data-filter-bar=""
          className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 md:px-5 md:py-3"
        >
          <ToggleGroup
            data-part="cl"
            aria-label={t('ebooks.shelf.filterLabel')}
            value={[filter]}
            onValueChange={(value: string[]) => {
              const next = value[0]
              if (next === 'all' || next === 'library') onFilterChange(next)
            }}
            className="min-w-0 max-w-full flex-wrap"
          >
            <ToggleGroupItem data-part="cl/chip" value="all">
              {t('ebooks.shelf.filterAll', { count: allBooksCount })}
            </ToggleGroupItem>
            <ToggleGroupItem data-part="cl/chip-2" value="library">
              {t('ebooks.shelf.filterLibrary', { count: libraryCount })}
            </ToggleGroupItem>
          </ToggleGroup>

          {levels.length > 1 ? (
            <>
              <Separator orientation="vertical" className="hidden sm:block" />
              <Separator orientation="horizontal" className="sm:hidden" />
              <ToggleGroup
                data-part="cl-2"
                aria-label={t('ebooks.shelf.levelFilterLabel')}
                value={[levelFilter ?? ALL_LEVELS]}
                onValueChange={(value: string[]) => {
                  const next = value[0]
                  if (next !== undefined) onLevelFilterChange(next === ALL_LEVELS ? null : next)
                }}
                className="min-w-0 max-w-full flex-wrap"
              >
                <ToggleGroupItem value={ALL_LEVELS}>{t('ebooks.shelf.allLevels')}</ToggleGroupItem>
                {levels.map((level) => (
                  <ToggleGroupItem key={level} value={level}>
                    {level}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </>
          ) : null}
        </SectionSurface>

        {seriesGroups.length === 0 ? (
          <SectionSurface className="rounded-4xl p-6 md:p-10">
            <Empty className="p-0 md:p-0">
              <EmptyHeader>
                <EmptyMedia>
                  <CoverIllustration
                    illustrationKey={BOOK_ILLUSTRATION_KEY}
                    seed={isLibraryEmpty ? 'ST-C-EBOOKS-LIBRARY-EMPTY' : 'ST-C-EBOOKS-NO-MATCH'}
                    className="size-28"
                  />
                </EmptyMedia>
                <EmptyTitle>{t(isLibraryEmpty ? 'ebooks.shelf.libraryEmptyTitle' : 'ebooks.shelf.noMatchTitle')}</EmptyTitle>
                <EmptyDescription>
                  {t(isLibraryEmpty ? 'ebooks.shelf.libraryEmptyBody' : 'ebooks.shelf.noMatchBody')}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={onClearFilters}>
                  {t(isLibraryEmpty ? 'ebooks.shelf.showAll' : 'ebooks.shelf.clearFilters')}
                </Button>
              </EmptyContent>
            </Empty>
          </SectionSurface>
        ) : (
          <div className="flex min-w-0 flex-col gap-10 md:gap-12">
            {seriesGroups.map((group, groupIndex) => (
              <div key={group.seriesId} className="flex min-w-0 flex-col gap-4 md:gap-5">
                {group.title !== '' ? (
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 data-free-name="" className="type-heading text-foreground">
                      {group.title}
                    </h3>
                    {group.description ? (
                      <p className="max-w-2xl text-muted-foreground type-meta">{group.description}</p>
                    ) : null}
                  </div>
                ) : null}
                <EbookShelfGrid
                  part={groupIndex === 0 ? 'books-2' : `books-${groupIndex + 2}`}
                  label={group.title || t('ebooks.shelf.catalogueTitle')}
                >
                  {group.books.map((book, bookIndex) => (
                    <EbookShelfCard
                      key={book.id}
                      part={`books-${groupIndex + 2}/bkw${bookIndex === 0 ? '' : `-${bookIndex + 1}`}`}
                      book={book}
                      coverUrl={book.coverMediaId === null ? undefined : coverUrls[book.coverMediaId]}
                    />
                  ))}
                </EbookShelfGrid>
              </div>
            ))}
          </div>
        )}
      </section>
    </StagePageShell>
  )
}

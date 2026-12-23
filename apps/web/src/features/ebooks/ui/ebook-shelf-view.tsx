import { CheckIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { CoverIllustration, ReadHubSwitcher, ROW_LIST } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'
import type { EbookSeriesGroup, EbookShelfFilter, EbookShelfStage } from '../domain/ebook-shelf-model'

import { EbookHubStage, EbookHubStageSkeleton } from './ebook-hub-stage'
import { EbookRow, EbookRowList } from './ebook-row'
import { EbookShelfCard, EbookShelfGrid } from './ebook-shelf-card'

const ALL_LEVELS = '__all__'
const BOOK_ILLUSTRATION_KEY = 13
const SECTION = 'flex min-w-0 flex-col gap-4 md:gap-6'

export interface EbookShelfViewProps {
  status: 'loading' | 'ready' | 'error'
  filter: EbookShelfFilter
  levelFilter: string | null
  allBooksCount: number
  libraryCount: number
  levels: readonly string[]
  stage: EbookShelfStage | null
  seriesGroups: readonly EbookSeriesGroup[]
  coverUrls: Readonly<Record<string, string>>
  onFilterChange: (next: EbookShelfFilter) => void
  onLevelFilterChange: (next: string | null) => void
  onClearFilters: () => void
  onRetry: () => void
}

type CoverUrls = EbookShelfViewProps['coverUrls']

const coverOf = (book: EbookSummary, coverUrls: CoverUrls) => (book.coverMediaId === null ? undefined : coverUrls[book.coverMediaId])
const partOf = (list: string, index: number) => `${list}/bkw${index === 0 ? '' : `-${index + 1}`}`

function HubBar() {
  const t = useT()
  return (
    <div data-part="ph" className="flex items-center gap-2">
      <ReadHubSwitcher active="ebooks" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="w-56 p-0 large-type:w-64" />
    </div>
  )
}

function BookList({ books, coverUrls, covers, label, part }: { books: readonly EbookSummary[]; coverUrls: CoverUrls; covers: boolean; label: string; part: string }) {
  if (!covers) {
    return (
      <EbookRowList part={part} label={label}>
        {books.map((book, index) => (
          <EbookRow key={book.id} part={partOf(part, index)} book={book} coverUrl={coverOf(book, coverUrls)} />
        ))}
      </EbookRowList>
    )
  }
  return (
    <EbookShelfGrid part={part} label={label}>
      {books.map((book, index) => (
        <EbookShelfCard key={book.id} part={partOf(part, index)} book={book} coverUrl={coverOf(book, coverUrls)} />
      ))}
    </EbookShelfGrid>
  )
}

function BookListSkeleton({ covers }: { covers: boolean }) {
  if (covers) {
    return (
      <EbookShelfGrid aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <li key={index} className="flex flex-col gap-3">
            <Skeleton className="aspect-5/7" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </EbookShelfGrid>
    )
  }
  return (
    <ul aria-hidden="true" className={ROW_LIST}>
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className="flex min-h-20 items-center gap-3.5 py-3">
          <Skeleton className="h-15.5 w-11.5" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function DownloadedToggle({ filter, libraryCount, onFilterChange }: Pick<EbookShelfViewProps, 'filter' | 'libraryCount' | 'onFilterChange'>) {
  const t = useT()
  return (
    <Toggle data-part="cl/tgl" variant="outline" pressed={filter === 'library'} onPressedChange={(pressed) => onFilterChange(pressed ? 'library' : 'all')} className="shrink-0">
      <CheckIcon data-icon="inline-start" aria-hidden="true" />
      {t('ebooks.shelf.filterLibrary', { count: libraryCount })}
    </Toggle>
  )
}

function LevelChips({ levels, levelFilter, onLevelFilterChange }: Pick<EbookShelfViewProps, 'levels' | 'levelFilter' | 'onLevelFilterChange'>) {
  const t = useT()
  return (
    <ToggleGroup
      data-part="cl"
      aria-label={t('ebooks.shelf.levelFilterLabel')}
      value={[levelFilter ?? ALL_LEVELS]}
      onValueChange={(value: string[]) => value[0] !== undefined && onLevelFilterChange(value[0] === ALL_LEVELS ? null : value[0])}
      className="flex-nowrap md:flex-wrap"
    >
      <ToggleGroupItem data-part="cl/chip" value={ALL_LEVELS}>
        {t('ebooks.shelf.allLevels')}
      </ToggleGroupItem>
      {levels.map((level, index) => (
        <ToggleGroupItem key={level} data-part={`cl/chip-${index + 2}`} value={level}>
          {level}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function NoMatch({ libraryEmpty, onClearFilters }: { libraryEmpty: boolean; onClearFilters: () => void }) {
  const t = useT()
  return (
    <Empty className="py-6 md:py-10">
      <EmptyHeader>
        <EmptyMedia>
          <CoverIllustration illustrationKey={BOOK_ILLUSTRATION_KEY} seed={libraryEmpty ? 'ST-C-EBOOKS-LIBRARY-EMPTY' : 'ST-C-EBOOKS-NO-MATCH'} className="size-28" />
        </EmptyMedia>
        <EmptyTitle>{t(libraryEmpty ? 'ebooks.shelf.libraryEmptyTitle' : 'ebooks.shelf.noMatchTitle')}</EmptyTitle>
        <EmptyDescription>{t(libraryEmpty ? 'ebooks.shelf.libraryEmptyBody' : 'ebooks.shelf.noMatchBody')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" onClick={onClearFilters}>
          {t(libraryEmpty ? 'ebooks.shelf.showAll' : 'ebooks.shelf.clearFilters')}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

function ShelfSection({ props, covers }: { props: EbookShelfViewProps; covers: boolean }) {
  const t = useT()
  const { seriesGroups, coverUrls, levels } = props
  const toggle = <DownloadedToggle filter={props.filter} libraryCount={props.libraryCount} onFilterChange={props.onFilterChange} />
  const chips = levels.length > 1 ? <LevelChips levels={levels} levelFilter={props.levelFilter} onLevelFilterChange={props.onLevelFilterChange} /> : null
  return (
    <section aria-labelledby="ebooks-shelf" className={SECTION}>
      <div data-part="sh" className="flex items-center justify-between gap-4">
        <h2 id="ebooks-shelf" data-part="sh/h2" className="type-heading text-foreground">
          {t('ebooks.shelf.catalogueTitle')}
        </h2>
        {covers ? toggle : null}
      </div>
      {covers && chips === null ? null : (
        <div className="-mx-4 flex scrollbar-none items-center gap-2 overflow-x-auto px-4 md:mx-0 md:overflow-visible md:px-0">
          {covers ? null : toggle}
          {chips}
        </div>
      )}
      {seriesGroups.length === 0 ? (
        <NoMatch libraryEmpty={props.filter === 'library' && props.libraryCount === 0} onClearFilters={props.onClearFilters} />
      ) : (
        <div className="flex min-w-0 flex-col gap-8 md:gap-10">
          {seriesGroups.map((group, index) => (
            <div key={group.seriesId} className="flex min-w-0 flex-col gap-2 md:gap-4">
              {group.title === '' ? null : (
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 data-free-name="" className="type-label text-muted-foreground md:type-item md:text-foreground">
                    {group.title}
                  </h3>
                  {covers && group.description ? <p className="max-w-2xl type-meta text-muted-foreground">{group.description}</p> : null}
                </div>
              )}
              <BookList books={group.books} coverUrls={coverUrls} covers={covers} label={group.title || t('ebooks.shelf.catalogueTitle')} part={index === 0 ? 'books' : `books-${index + 1}`} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function shelfContent(props: EbookShelfViewProps, covers: boolean, t: ReturnType<typeof useT>): ReactNode {
  if (props.status === 'error') {
    return (
      <>
        {covers ? null : <HubBar />}
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.shelf.loadError')}</AlertTitle>
          <AlertDescription>{t('ebooks.shelf.loadErrorBody')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              {t('ebooks.shelf.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </>
    )
  }
  if (props.status === 'loading') {
    return (
      <>
        <EbookHubStageSkeleton />
        {covers ? null : <HubBar />}
        <BookListSkeleton covers={covers} />
      </>
    )
  }
  if (props.allBooksCount === 0) {
    return (
      <>
        {covers ? null : <HubBar />}
        <Empty className="py-6 md:py-10">
          <EmptyHeader>
            <EmptyMedia>
              <CoverIllustration illustrationKey={BOOK_ILLUSTRATION_KEY} seed="ST-C-EBOOKS-EMPTY" className="size-28" />
            </EmptyMedia>
            <EmptyTitle>{t('ebooks.shelf.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('ebooks.shelf.emptyBody')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    )
  }
  const { stage } = props
  return (
    <>
      {stage === null ? null : <EbookHubStage stage={stage} coverUrl={coverOf(stage.book, props.coverUrls)} />}
      {covers ? null : <HubBar />}
      <ShelfSection props={props} covers={covers} />
    </>
  )
}

export function EbookShelfView(props: EbookShelfViewProps) {
  const t = useT()
  const covers = useFormFactor() === 'desktop'
  return (
    <div data-launch-state={props.status} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        <h1 data-part="ph/h1" className={cn('type-display text-foreground', !covers && 'sr-only')}>
          {t('ebooks.title')}
        </h1>
        {shelfContent(props, covers, t)}
      </div>
    </div>
  )
}

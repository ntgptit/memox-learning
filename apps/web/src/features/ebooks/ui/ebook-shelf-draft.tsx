import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, LogoMonogram, ReadHubSwitcher, ROW_LIST } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'

import { EbookBookCover, EbookShelfCard } from './ebook-shelf-card'
import type { EbookShelfViewProps } from './ebook-shelf-view'

const ALL_LEVELS = '__all__'
const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage text-foreground md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 large-type:pr-5 md:pt-8 md:pl-10 md:large-type:pr-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
const ACTION = buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })
const SECTION = 'flex min-w-0 flex-col gap-4 md:gap-6'
const COVER_GRID = 'grid grid-cols-3 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-8 lg:grid-cols-5 xl:grid-cols-7'

type Variant = 'a' | 'b' | 'c'

function Stage({ book, coverUrl }: { book: EbookSummary; coverUrl?: string }) {
  const t = useT()
  const roomy = useFormFactor() === 'desktop'
  const percent = clampPercent(book.completionPct)
  const reading = book.lastChapterId !== null
  const downloaded = book.inLibrary && book.downloadedOnDevice
  const chapters = t('ebooks.shelf.chapterCount', { count: book.chapterCount })
  return (
    <div className={LIFT}>
      <section aria-labelledby="ebooks-stage-title" data-part="band" className={BLOCK}>
        <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
        <div className={WORDS}>
          <p data-part="band/lb" className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">
            {reading ? 'Đang đọc' : 'Bắt đầu với'}
          </p>
          <h2 id="ebooks-stage-title" data-part="band/h2" data-free-name="" className="mt-3.5 line-clamp-2 break-keep type-title">
            {book.title}
          </h2>
          <p data-part="band/meta" className="mt-1 type-meta text-muted-foreground md:type-lead">
            {downloaded ? `${chapters} · ${t('ebooks.shelf.inLibrary')}` : chapters}
          </p>
          <p data-part="band/score" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-4">
            <span data-part="band/score/b" className="type-score">
              {reading ? `${percent}%` : book.chapterCount}
            </span>{' '}
            <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">
              {reading ? 'đã đọc' : 'bài học'}
            </span>
          </p>
        </div>
        <div aria-hidden="true" data-part="band/scl" className="relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-10 md:pl-6 large-type:hidden">
          <div className="w-24 md:w-48">
            <EbookBookCover book={book} coverUrl={coverUrl} decorative hideLevel={!roomy} className="aspect-5/7 h-auto w-full md:h-auto md:w-full" />
          </div>
        </div>
        <div className={FOOT}>
          {reading ? <Progress data-part="band/bar" value={percent} aria-label={t('ebooks.progress.percent', { percent })} className="md:max-w-90" /> : null}
          <div className={cn('flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-6', reading ? 'mt-4 md:mt-5' : 'md:mt-1')}>
            {reading && book.lastChapterId !== null ? (
              <AppLink to="/ebooks/$ebookId/chapters/$chapterId" params={{ ebookId: book.id, chapterId: book.lastChapterId }} data-part="band/btn" data-primary-action="" className={ACTION}>
                {t('ebooks.detail.resumeReading')}
              </AppLink>
            ) : (
              <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} data-part="band/btn" data-primary-action="" className={ACTION}>
                {t('ebooks.shelf.openBook')}
              </AppLink>
            )}
            {reading ? (
              <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} data-part="band/more" className="hidden min-h-13 items-center gap-1 type-button whitespace-nowrap text-foreground md:inline-flex">
                {t('ebooks.shelf.viewContents')}
                <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
              </AppLink>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  )
}

function BookRow({ book, coverUrl }: { book: EbookSummary; coverUrl?: string }) {
  const t = useT()
  const percent = clampPercent(book.completionPct)
  const downloaded = book.inLibrary && book.downloadedOnDevice
  return (
    <li className="min-w-0">
      <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} className="flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3">
        <EbookBookCover book={book} coverUrl={coverUrl} size="s" decorative hideLevel />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span data-free-name="" className="truncate type-item text-foreground">
            {book.title}
          </span>
          <span className="flex min-w-0 items-center gap-1 type-meta text-muted-foreground">
            <span className="truncate">{t('ebooks.shelf.chapterCount', { count: book.chapterCount })}</span>
            {downloaded ? (
              <span className="inline-flex shrink-0 items-center gap-1">
                · <CheckIcon aria-hidden="true" className="size-4 text-primary" />
                {t('ebooks.shelf.inLibrary')}
              </span>
            ) : null}
          </span>
          {percent > 0 ? <Progress value={percent} size="sm" aria-label={t('ebooks.progress.percent', { percent })} className="max-w-60" /> : null}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

function BookList({ books, coverUrls, covers, label, limit }: { books: readonly EbookSummary[]; coverUrls: Readonly<Record<string, string>>; covers: boolean; label: string; limit?: number }) {
  const shown = limit === undefined ? books : books.slice(0, limit)
  const urlOf = (book: EbookSummary) => (book.coverMediaId === null ? undefined : coverUrls[book.coverMediaId])
  if (!covers) {
    return (
      <ul aria-label={label} className={ROW_LIST}>
        {shown.map((book) => (
          <BookRow key={book.id} book={book} coverUrl={urlOf(book)} />
        ))}
      </ul>
    )
  }
  return (
    <ul aria-label={label} className={COVER_GRID}>
      {shown.map((book) => (
        <EbookShelfCard key={book.id} book={book} coverUrl={urlOf(book)} />
      ))}
    </ul>
  )
}

function SectionHead({ id, title, hint, action }: { id: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} className="type-heading text-foreground">
          {title}
        </h2>
        {hint === undefined ? null : <p className="type-meta text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

export function EbookShelfDraft({ variant, ...props }: EbookShelfViewProps & { variant: Variant }) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const covers = desktop || variant === 'c'
  const { continueBook, coverUrls, libraryBooks, seriesGroups, levels, levelFilter, filter, libraryCount } = props
  const stageBook = continueBook ?? seriesGroups[0]?.books[0] ?? null
  const downloadedOnly = (
    <Toggle variant="outline" size="lg" pressed={filter === 'library'} onPressedChange={(pressed) => props.onFilterChange(pressed ? 'library' : 'all')} className="min-h-11 shrink-0">
      <CheckIcon data-icon="inline-start" aria-hidden="true" />
      {t('ebooks.shelf.filterLibrary', { count: libraryCount })}
    </Toggle>
  )
  const withToggle = variant !== 'a'
  return (
    <div data-launch-state="ready" className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        <h1 data-part="ph/h1" className={cn('type-display text-foreground', !desktop && 'sr-only')}>
          {t('ebooks.title')}
        </h1>
        {stageBook === null ? null : <Stage book={stageBook} coverUrl={stageBook.coverMediaId === null ? undefined : coverUrls[stageBook.coverMediaId]} />}
        {desktop ? null : (
          <div data-part="ph" className="flex items-center gap-2">
            <ReadHubSwitcher active="ebooks" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="w-56 p-0 large-type:w-64" />
          </div>
        )}
        {variant === 'a' && libraryBooks.length > 0 ? (
          <section aria-labelledby="ebooks-offline" className={SECTION}>
            <SectionHead id="ebooks-offline" title={t('ebooks.shelf.downloadedSection')} hint={desktop ? t('ebooks.shelf.downloadedHint') : undefined} />
            <BookList books={libraryBooks} coverUrls={coverUrls} covers={covers} label={t('ebooks.shelf.downloadedSection')} limit={desktop ? 7 : 3} />
          </section>
        ) : null}
        <section aria-labelledby="ebooks-catalogue" className={SECTION}>
          <SectionHead id="ebooks-catalogue" title={t('ebooks.shelf.catalogueTitle')} action={withToggle && desktop ? downloadedOnly : undefined} />
          {levels.length > 1 || (withToggle && !desktop) ? (
            <div className="-mx-4 flex scrollbar-none items-center gap-2 overflow-x-auto px-4 md:mx-0 md:overflow-visible md:px-0">
              {withToggle && !desktop ? downloadedOnly : null}
              {levels.length > 1 ? (
                <ToggleGroup
                  aria-label={t('ebooks.shelf.levelFilterLabel')}
                  value={[levelFilter ?? ALL_LEVELS]}
                  onValueChange={(value: string[]) => value[0] !== undefined && props.onLevelFilterChange(value[0] === ALL_LEVELS ? null : value[0])}
                  className="flex-nowrap md:flex-wrap"
                >
                  <ToggleGroupItem value={ALL_LEVELS}>{t('ebooks.shelf.allLevels')}</ToggleGroupItem>
                  {levels.map((level) => (
                    <ToggleGroupItem key={level} value={level}>
                      {level}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              ) : null}
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col gap-8 md:gap-10">
            {seriesGroups.map((group) => (
              <div key={group.seriesId} className="flex min-w-0 flex-col gap-2 md:gap-4">
                {group.title === '' ? null : (
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 data-free-name="" className="type-item text-foreground">
                      {group.title}
                    </h3>
                    {group.description && desktop ? <p className="max-w-2xl type-meta text-muted-foreground">{group.description}</p> : null}
                  </div>
                )}
                <BookList books={group.books} coverUrls={coverUrls} covers={covers} label={group.title || t('ebooks.shelf.catalogueTitle')} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

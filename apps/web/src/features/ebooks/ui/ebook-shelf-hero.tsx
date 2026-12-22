import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ObjectCompact, SectionSurface, StagePageShell } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'

import { EbookBookCover } from './ebook-shelf-card'
import { EBOOK_STAGE_PILL } from './ebook-stage'

export function EbookContinueHero({ book, coverUrl, header }: { book: EbookSummary; coverUrl?: string; header?: ReactNode }) {
  const t = useT()
  const percent = clampPercent(book.completionPct)
  const cover = <EbookBookCover book={book} coverUrl={coverUrl} size="l" hideLevel />
  const hasResumeChapter = book.lastChapterId !== null
  const isDownloaded = book.inLibrary && book.downloadedOnDevice
  const chapterMeta = t('ebooks.shelf.chapterCount', { count: book.chapterCount })
  const displayTitle = glueLastWord(book.title.replace(/ · /g, '\u00A0· '))

  return (
    <section aria-labelledby="ebooks-hero-title">
      <h1 className="sr-only type-title">{t('ebooks.title')}</h1>
      {header}
      <div
        data-part="band/shero"
        className={cn(
          'flex flex-col gap-4 px-4 pb-5 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12',
          header === undefined ? 'pt-5' : 'pt-3',
        )}
      >
        <AppLink
          to="/ebooks/$ebookId"
          params={{ ebookId: book.id }}
          data-part="band/shero/bkw"
          tabIndex={-1}
          aria-hidden="true"
          className="hidden shrink-0 rounded-2xl md:block"
        >
          {cover}
        </AppLink>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start gap-4">
            <AppLink
              to="/ebooks/$ebookId"
              params={{ ebookId: book.id }}
              tabIndex={-1}
              aria-hidden="true"
              className="shrink-0 rounded-2xl md:hidden"
            >
              <ObjectCompact fit="upright">{cover}</ObjectCompact>
            </AppLink>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-2">
                <span data-part="band/shero/meta" className={EBOOK_STAGE_PILL}>
                  {book.seriesTitle !== '' ? book.seriesTitle : t('ebooks.shelf.continueLabel')}
                </span>
                {book.level ? <span className={cn(EBOOK_STAGE_PILL, 'max-md:hidden')}>{book.level}</span> : null}
                {isDownloaded ? (
                  <span className={cn(EBOOK_STAGE_PILL, 'max-md:hidden')}>
                    <CheckIcon aria-hidden="true" className="size-4" />
                    {t('ebooks.shelf.inLibrary')}
                  </span>
                ) : null}
              </div>
              <h2
                data-part="band/shero/h1"
                id="ebooks-hero-title"
                data-free-name=""
                aria-label={book.title}
                className="mt-2 break-keep type-display text-foreground"
              >
                {displayTitle}
              </h2>
              <p data-part="band/shero/lead" className="mt-2 text-muted-foreground type-lead">
                {isDownloaded ? `${chapterMeta} · ${t('ebooks.shelf.inLibrary')}` : chapterMeta}
              </p>
            </div>
          </div>
          {percent > 0 || (book.exerciseChecked ?? 0) > 0 ? (
            <>
              <Progress
                data-part="band/shero/bar"
                value={percent}
                size="sm"
                aria-label={t((book.exerciseTotal ?? 0) > 0 ? 'ebooks.progress.reading' : 'ebooks.progress.percent', { percent })}
                className="mt-4 max-w-105"
              />
              <p data-part="band/shero/meta-2" aria-hidden="true" className="mt-2 text-muted-foreground type-meta tabular-nums">
                {(book.exerciseTotal ?? 0) > 0
                  ? `${t('ebooks.progress.reading', { percent })} · ${t('ebooks.progress.exercises', {
                      checked: Math.min(book.exerciseTotal ?? 0, book.exerciseChecked ?? 0),
                      total: book.exerciseTotal ?? 0,
                    })}`
                  : t('ebooks.progress.percent', { percent })}
              </p>
            </>
          ) : null}
          <ActionGroup data-part="band/shero/cl" className="mt-4 w-full min-w-0 gap-3 md:mt-6 md:w-auto">
            {hasResumeChapter && book.lastChapterId !== null ? (
              <AppLink
                data-part="band/shero/cl/btn"
                to="/ebooks/$ebookId/chapters/$chapterId"
                params={{ ebookId: book.id, chapterId: book.lastChapterId }}
                className={buttonVariants({ size: 'lg', className: 'grow md:grow-0' })}
              >
                {t('ebooks.detail.resumeReading')}
                <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
              </AppLink>
            ) : (
              <AppLink
                data-part="band/shero/cl/btn"
                to="/ebooks/$ebookId"
                params={{ ebookId: book.id }}
                className={buttonVariants({ size: 'lg', className: 'grow md:grow-0' })}
              >
                {t('ebooks.shelf.openBook')}
                <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
              </AppLink>
            )}
            {hasResumeChapter ? (
              <AppLink
                data-part="band/shero/cl/btn-2"
                to="/ebooks/$ebookId"
                params={{ ebookId: book.id }}
                className={buttonVariants({ variant: 'outline', size: 'lg', className: 'max-md:hidden' })}
              >
                {t('ebooks.shelf.viewContents')}
              </AppLink>
            ) : null}
          </ActionGroup>
        </div>
      </div>
    </section>
  )
}

export function EbookCatalogueStage({
  totalCount,
  libraryCount,
  header,
  showPills = true,
}: {
  totalCount: number
  libraryCount: number
  header?: ReactNode
  showPills?: boolean
}) {
  const t = useT()
  return (
    <section aria-labelledby="ebooks-catalogue-title">
      {header}
      <div className={cn('flex flex-col gap-4 px-4 pb-6 md:px-10 md:pt-8 md:pb-10', header === undefined ? 'pt-5' : 'pt-3')}>
        <h1 id="ebooks-catalogue-title" className="type-display text-foreground max-md:sr-only">
          {t('ebooks.title')}
        </h1>
        <p className="max-w-2xl text-muted-foreground type-lead">{t('ebooks.shelf.subtitle')}</p>
        {showPills ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className={EBOOK_STAGE_PILL}>{t('ebooks.shelf.totalCount', { count: totalCount })}</span>
            <span className={EBOOK_STAGE_PILL}>{t('ebooks.shelf.filterLibrary', { count: libraryCount })}</span>
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function EbookShelfSkeleton({ header }: { header?: ReactNode }) {
  const t = useT()
  return (
    <StagePageShell
      launchState="loading"
      ariaBusy
      band={
        <div>
          {header}
          <div className={cn('flex flex-col gap-5 px-4 pb-6 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12', header === undefined ? 'pt-5' : 'pt-3')}>
            <Skeleton className="hidden h-84 w-60 shrink-0 md:block" />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-9 w-3/4 md:h-12" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-12 w-44" />
            </div>
          </div>
        </div>
      }
      bodyClassName="gap-8 pt-8 md:pt-12"
    >
      <SectionSurface role="status" aria-busy="true" aria-label={t('common.loading')} className="rounded-4xl p-5 md:p-6">
        <ul aria-hidden="true" className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-6 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((index) => (
            <li key={index} className="flex flex-col gap-3">
              <Skeleton className="aspect-5/7" />
              <Skeleton className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      </SectionSurface>
    </StagePageShell>
  )
}

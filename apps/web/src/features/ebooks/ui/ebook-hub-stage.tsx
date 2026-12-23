import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, LogoMonogram } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'
import { isBookDownloaded, type EbookShelfStage } from '../domain/ebook-shelf-model'

import { EbookBookCover } from './ebook-shelf-card'

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage text-foreground md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 large-type:pr-5 md:pt-8 md:pl-10 md:large-type:pr-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
const ACTION = buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })
const TITLE_ID = 'ebooks-hub-stage-title'

interface StageWords {
  label: string
  meta: string
  figure: string
  unit: string
  figureSpoken: boolean
}

function Watermark() {
  return <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
}

function StageCover({ book, coverUrl }: { book: EbookSummary; coverUrl?: string }) {
  const roomy = useFormFactor() === 'desktop'
  return (
    <div aria-hidden="true" data-part="band/scl" className="relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-10 md:pl-6 large-type:hidden">
      <div className="w-24 md:w-48">
        <EbookBookCover book={book} coverUrl={coverUrl} decorative hideLevel={!roomy} className="aspect-5/7 h-auto w-full md:h-auto md:w-full" />
      </div>
    </div>
  )
}

function StageBlock({ book, coverUrl, words, progress, actions }: { book: EbookSummary; coverUrl?: string; words: StageWords; progress: ReactNode; actions: ReactNode }) {
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <p data-part="band/lb" className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">
            {words.label}
          </p>
          <h2 id={TITLE_ID} data-part="band/h2" data-free-name="" className="mt-3.5 line-clamp-2 break-keep type-title">
            {book.title}
          </h2>
          {words.meta === '' ? null : (
            <p data-part="band/meta" className="mt-1 type-meta text-muted-foreground md:type-lead">
              {words.meta}
            </p>
          )}
          <p aria-hidden={words.figureSpoken ? undefined : true} data-part="band/score" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-4">
            <span data-part="band/score/b" className="type-score">
              {words.figure}
            </span>{' '}
            <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">
              {words.unit}
            </span>
          </p>
        </div>
        <StageCover book={book} coverUrl={coverUrl} />
        <div className={FOOT}>
          {progress}
          <div className={cn('flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-6', progress === null ? 'md:mt-1' : 'mt-4 md:mt-5')}>{actions}</div>
        </div>
      </section>
    </div>
  )
}

function ContinueStage({ book, coverUrl }: { book: EbookSummary; coverUrl?: string }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const percent = clampPercent(book.completionPct)
  const exerciseTotal = book.exerciseTotal ?? 0
  const lessons = t('ebooks.shelf.chapterCount', { count: book.chapterCount })
  return (
    <StageBlock
      book={book}
      coverUrl={coverUrl}
      words={{
        label: t('ebooks.shelf.continueLabel'),
        meta: isBookDownloaded(book) ? `${lessons} · ${t('ebooks.shelf.inLibrary')}` : lessons,
        figure: formatNumber(percent / 100, { style: 'percent' }),
        unit: t('ebooks.stage.readUnit'),
        figureSpoken: false,
      }}
      progress={
        <>
          <Progress data-part="band/bar" value={percent} aria-label={t(exerciseTotal > 0 ? 'ebooks.progress.reading' : 'ebooks.progress.percent', { percent })} className="md:max-w-90" />
          {exerciseTotal > 0 ? (
            <p data-part="band/meta-2" className="mt-2 type-meta text-muted-foreground tabular-nums">
              {t('ebooks.progress.exercises', { checked: Math.min(exerciseTotal, book.exerciseChecked ?? 0), total: exerciseTotal })}
            </p>
          ) : null}
        </>
      }
      actions={
        book.lastChapterId === null ? (
          <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} data-part="band/btn" data-primary-action="" className={ACTION}>
            {t('ebooks.shelf.openBook')}
          </AppLink>
        ) : (
          <>
            <AppLink to="/ebooks/$ebookId/chapters/$chapterId" params={{ ebookId: book.id, chapterId: book.lastChapterId }} data-part="band/btn" data-primary-action="" className={ACTION}>
              {t('ebooks.detail.resumeReading')}
            </AppLink>
            <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} data-part="band/more" className="hidden min-h-13 items-center gap-1 type-button whitespace-nowrap text-foreground md:inline-flex">
              {t('ebooks.shelf.viewContents')}
              <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
            </AppLink>
          </>
        )
      }
    />
  )
}

function StartStage({ book, coverUrl }: { book: EbookSummary; coverUrl?: string }) {
  const t = useT()
  const { formatNumber } = useIntl()
  return (
    <StageBlock
      book={book}
      coverUrl={coverUrl}
      words={{
        label: isBookDownloaded(book) ? t('ebooks.shelf.inLibrary') : t('ebooks.stage.start'),
        meta: book.level?.trim() ?? '',
        figure: formatNumber(book.chapterCount),
        unit: t('ebooks.stage.chaptersUnit', { count: book.chapterCount }),
        figureSpoken: true,
      }}
      progress={null}
      actions={
        <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} data-part="band/btn" data-primary-action="" className={ACTION}>
          {t('ebooks.shelf.openBook')}
        </AppLink>
      }
    />
  )
}

export function EbookHubStage({ stage, coverUrl }: { stage: EbookShelfStage; coverUrl?: string }) {
  return stage.kind === 'continue' ? <ContinueStage book={stage.book} coverUrl={coverUrl} /> : <StartStage book={stage.book} coverUrl={coverUrl} />
}

export function EbookHubStageSkeleton() {
  const t = useT()
  return (
    <div className={LIFT}>
      <div role="status" aria-busy="true" aria-label={t('common.loading')} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="mt-3.5 h-7 w-44 md:h-9 md:w-72" />
          <Skeleton className="mt-2 h-5 w-32 md:w-40" />
          <Skeleton className="mt-4 h-14 w-32 md:mt-auto md:h-20 md:w-44" />
        </div>
        <div className={FOOT}>
          <Skeleton className="h-3 w-full md:max-w-90" />
          <Skeleton className="mt-4 h-12 w-full md:mt-5 md:h-13 md:w-44" />
        </div>
      </div>
    </div>
  )
}

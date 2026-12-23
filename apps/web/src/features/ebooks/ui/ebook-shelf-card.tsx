import { CheckIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, StoryBook, type StoryBookSize } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'

export function EbookBookCover({
  book,
  coverUrl,
  size = 'm',
  hideLevel = false,
  decorative = false,
  className,
}: {
  book: Pick<EbookSummary, 'id' | 'title' | 'level'> & { seriesTitle?: string }
  coverUrl?: string
  size?: StoryBookSize
  hideLevel?: boolean
  decorative?: boolean
  className?: string
}) {
  return (
    <StoryBook
      kind="book"
      title={book.title}
      titleLang=""
      level={book.level ?? ''}
      hideLevelChip={hideLevel}
      seriesLabel={book.seriesTitle}
      image={coverUrl}
      illustration={{ seed: book.id }}
      size={size}
      decorative={decorative}
      className={className}
    />
  )
}

export function EbookShelfCard({
  book,
  coverUrl,
  part,
  className,
}: {
  book: EbookSummary
  coverUrl?: string
  part?: string
  className?: string
}) {
  const t = useT()
  const percent = clampPercent(book.completionPct)
  const chapterMeta = t('ebooks.shelf.chapterCount', { count: book.chapterCount })
  const isDownloaded = book.inLibrary && book.downloadedOnDevice

  return (
    <li data-part={part} className={cn('flex min-w-0 flex-col', className)}>
      <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} className="flex h-full min-w-0 flex-col rounded-2xl">
        <div className="relative flex min-w-0 flex-col">
          <EbookBookCover
            book={book}
            coverUrl={coverUrl}
            decorative
            className="aspect-5/7 h-auto w-full md:h-auto md:w-full"
          />
          {isDownloaded ? (
            <span className="pointer-events-none absolute -top-1.5 -left-1.5 inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background shadow-card-rest transition duration-200 ease-out motion-safe:lift:-translate-y-1 motion-safe:lift:-rotate-1 motion-safe:press:translate-y-0 motion-safe:press:rotate-0 motion-reduce:transition-none">
              <CheckIcon aria-hidden="true" className="size-4" />
              <span className="sr-only type-label">{t('ebooks.shelf.inLibrary')}</span>
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p data-free-name="" className="mt-2 line-clamp-2 min-h-2-lines type-item text-foreground md:mt-3">
            {book.title}
          </p>
          <p className="mt-1 truncate type-meta text-muted-foreground">
            {chapterMeta}
          </p>
          {percent > 0 ? (
            <Progress
              value={percent}
              size="sm"
              aria-label={t('ebooks.progress.percent', { percent })}
              className="mt-2 gap-0"
            />
          ) : (
            <span data-slot="progress-track-room" aria-hidden="true" className="invisible mt-2 h-1.5 w-full" />
          )}
        </div>
      </AppLink>
    </li>
  )
}

export function EbookShelfGrid({
  label,
  part,
  children,
  className,
  ...props
}: {
  label?: string
  part?: string
  children: ReactNode
  className?: string
  'aria-hidden'?: 'true'
}) {
  return (
    <ul
      data-part={part}
      aria-label={label}
      className={cn(
        'grid grid-cols-2 gap-x-4 gap-y-6 pt-2 md:grid-cols-4 md:gap-x-6 md:gap-y-8 lg:grid-cols-5 xl:grid-cols-7 large-type:md:grid-cols-3 large-type:lg:grid-cols-4 large-type:xl:grid-cols-5',
        className,
      )}
      {...props}
    >
      {children}
    </ul>
  )
}

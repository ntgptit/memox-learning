import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, ROW_LIST } from '@/shared/ui'

import type { EbookSummary } from '../domain/ebook-models'
import { isBookDownloaded } from '../domain/ebook-shelf-model'

import { EbookBookCover } from './ebook-shelf-card'

export function EbookRow({ book, coverUrl, part }: { book: EbookSummary; coverUrl?: string; part?: string }) {
  const t = useT()
  const percent = clampPercent(book.completionPct)
  const level = book.level?.trim() ?? ''
  const lessons = t('ebooks.shelf.chapterCount', { count: book.chapterCount })
  return (
    <li data-part={part} className="min-w-0">
      <AppLink to="/ebooks/$ebookId" params={{ ebookId: book.id }} className="flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3">
        <EbookBookCover book={book} coverUrl={coverUrl} size="s" decorative hideLevel />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span data-free-name="" className="line-clamp-2 type-item text-foreground">
            {book.title}
          </span>
          <span className="flex min-w-0 items-center gap-2 type-meta text-muted-foreground">
            <span className="truncate">{level === '' ? lessons : `${level} · ${lessons}`}</span>
            {isBookDownloaded(book) ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-foreground">
                <CheckIcon aria-hidden="true" className="size-4 text-primary" />
                {t('ebooks.shelf.downloadedMark')}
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

export function EbookRowList({ label, part, children, className }: { label: string; part?: string; children: ReactNode; className?: string }) {
  return (
    <ul data-part={part} aria-label={label} className={cn(ROW_LIST, className)}>
      {children}
    </ul>
  )
}

import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { MiniSheet, ROW_LIST } from '@/shared/ui'

import { partOf } from './use-part-names'

export const EXAM_STAGE_COLUMN = 'relative mx-auto w-full max-w-312 md:px-6 md:pt-4'
export const EXAM_STAGE_BAND = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-exam rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
export const EXAM_FLOAT_TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-10'

export const EXAM_FLAT_SHELL = 'flex flex-1 flex-col bg-background'
export const EXAM_FLAT_COLUMN = 'mx-auto flex w-full max-w-312 min-w-0 flex-col gap-8 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16'

export const EXAM_ROW_LINK = '@container group/row flex min-h-19 min-w-0 items-center gap-4 rounded-2xl py-3.5 md:min-h-18'

export interface ExamRowContentProps {
  part?: string
  lead?: ReactNode
  title: string
  badge?: ReactNode
  meta: string
  trailing?: ReactNode
  chevron?: boolean
}

export function ExamRowContent({ part, lead, title, badge, meta, trailing, chevron = false }: ExamRowContentProps) {
  return (
    <>
      <span data-part={partOf(part, 'rlead')} className="self-start @md:self-center">
        {lead ?? <MiniSheet />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 @md:flex-row @md:items-center @md:gap-4">
        <span data-part={partOf(part, 'rb')} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <span data-part={partOf(part, 'rb/tt')} className="truncate type-item text-foreground">{title}</span>
            {badge}
          </span>
          <span data-part={partOf(part, 'rb/st')} className="type-meta text-muted-foreground">{meta}</span>
        </span>
        {trailing === undefined ? null : (
          <span data-part={partOf(part, 'end')} className="flex shrink-0 items-center gap-3">
            {trailing}
          </span>
        )}
      </span>
      {chevron ? <ChevronRightIcon aria-hidden="true" data-part={partOf(part, 'go')} className="size-5 shrink-0 text-link" /> : null}
    </>
  )
}

export function ExamRows({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn(ROW_LIST, className)} {...props} />
}

export function ExamGroupHeading({ part, id, title, hint, link }: { part?: string; id: string; title: string; hint?: string; link?: ReactNode }) {
  return (
    <div data-part={part} className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 pb-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} data-part={partOf(part, 'h2')} className="type-heading text-foreground">
          {title}
        </h2>
        {hint === undefined ? null : <p data-part={partOf(part, 'meta')} className="type-meta text-muted-foreground">{hint}</p>}
      </div>
      {link}
    </div>
  )
}

export const GROUP_LINK = 'inline-flex min-h-11 shrink-0 items-center gap-1 type-label text-link hover:underline'

export const BACK_LINK = 'inline-flex min-h-11 items-center gap-1 type-label text-muted-foreground hover:text-foreground'

export function BackLinkContent({ label }: { label: string }) {
  return (
    <>
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {label}
    </>
  )
}

export function ExamRowsSkeleton({ rows = 3, label }: { rows?: number; label?: string }) {
  const t = useT()
  return (
    <div role="status" aria-busy="true" aria-label={label ?? t('common.loading')} className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-border py-3.5 last:border-b-0">
          <Skeleton className="size-11" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ExamLoadError({ title, online, description, onRetry }: { title: MessageId; online: boolean; description?: string; onRetry?: () => void }) {
  const t = useT()
  return (
    <Alert variant="destructive">
      <AlertTitle>{t(title)}</AlertTitle>
      <AlertDescription>{description ?? t(online ? 'exam.error.generic' : 'exam.error.network')}</AlertDescription>
      {onRetry === undefined ? null : (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {t('exam.retry')}
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}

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

export const EXAM_PAGE_SHELL = 'flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'
export const EXAM_STAGE_COLUMN = 'relative mx-auto w-full max-w-312 md:px-6 md:pt-4'
export const EXAM_STAGE_BAND = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-exam rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
export const EXAM_FLOAT_TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-10'
export const EXAM_BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'
export const EXAM_CARD_SURFACE = 'rounded-3xl border border-border bg-surface-raised p-3.5 shadow-card-rest sm:p-5 md:p-8'

export const EXAM_ROW_LINK = 'group/row flex min-h-18 min-w-0 items-center gap-4 rounded-2xl py-3.5'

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
      <span data-part={partOf(part, 'rlead')} className="self-start md:self-center">
        {lead ?? <MiniSheet />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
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
    <div data-part={part} className="flex items-end justify-between gap-4 pb-4">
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

export function ExamPageHeading({ back, title, description, actions, titleOnPhone = true, display = false }: { back?: ReactNode; title: string; description?: string; actions?: ReactNode; titleOnPhone?: boolean; display?: boolean }) {
  return (
    <header className="flex flex-col gap-2">
      {back === undefined ? null : <div className="max-md:hidden">{back}</div>}
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 data-part="h1" className={cn(display ? 'type-display' : 'type-title', 'text-foreground', !titleOnPhone && 'max-md:sr-only')}>{title}</h1>
          {description === undefined ? null : <p data-part="lead" className="max-w-2xl type-lead text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
    </header>
  )
}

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

export function ExamFramedRowsSkeleton({ count = 3, label }: { count?: number; label: string }) {
  return (
    <div className={EXAM_BENTO_CARD}>
      <ExamRowsSkeleton rows={count} label={label} />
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

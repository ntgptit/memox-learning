import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/lib/utils'

export const STATS_PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'
export const STATS_BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'
export const STATS_BENTO_TRAY = 'rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:p-5'
export const STATS_BACK_LINK = 'hidden min-h-11 w-fit items-center gap-1 rounded-lg type-label text-muted-foreground hover:text-foreground md:inline-flex'

const STATS_STAGE_COLUMN = 'relative mx-auto w-full max-w-312 md:px-6 md:pt-4'
const STATS_STAGE_BAND = 'dark scheme-stage overflow-x-clip bg-stage rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const STATS_FLOAT_TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-10'

const BAND_WITH_TRAY = 'px-4 pt-4 pb-10 md:px-10 md:pt-8 md:pb-16'
const BAND_COMPACT = 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8'

export function StatsStageFrame({
  children,
  tray,
  columnClassName,
  bandClassName,
}: {
  children: ReactNode
  tray?: ReactNode
  columnClassName?: string
  bandClassName?: string
}) {
  const hasTray = tray !== undefined && tray !== null && tray !== false
  return (
    <div className={cn(STATS_STAGE_COLUMN, columnClassName)}>
      <div data-part="band" className={cn(STATS_STAGE_BAND, hasTray ? BAND_WITH_TRAY : BAND_COMPACT, bandClassName)}>
        {children}
      </div>
      {hasTray ? <div className={STATS_FLOAT_TRAY}>{tray}</div> : null}
    </div>
  )
}

export function StatsFramedLoading({ label, blocks }: { label: string; blocks: 'stats' | 'streak' }) {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
      <p role="status" className="sr-only type-meta">
        {label}
      </p>
      {blocks === 'stats' ? (
        <>
          <div className={cn(STATS_BENTO_CARD, 'grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6')}>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
          <div className={cn(STATS_BENTO_CARD, 'flex flex-col gap-4')}>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-44 w-full" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className={cn(STATS_BENTO_CARD, 'flex flex-col gap-3')}>
              <Skeleton className="h-6 w-44" />
              <Skeleton className="h-48 w-full" />
            </div>
            <div className={cn(STATS_BENTO_CARD, 'flex flex-col gap-3')}>
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className={cn(STATS_BENTO_CARD, 'grid grid-cols-3 gap-4 md:gap-6')}>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className={cn(STATS_BENTO_CARD, 'flex flex-col gap-4 lg:col-span-7')}>
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-72 w-full" />
            </div>
            <div className={cn(STATS_BENTO_CARD, 'flex flex-col gap-4 lg:col-span-5')}>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-28 w-full" />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

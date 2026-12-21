import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export const DECK_PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'
export const DECK_BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'
export const DECK_BENTO_TRAY = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-popover-elevated md:p-6'
export const DECK_BENTO_LIST = 'overflow-hidden rounded-4xl border border-border bg-surface-raised shadow-card-rest'

const DECK_STAGE_COLUMN = 'relative mx-auto w-full max-w-312 md:px-6 md:pt-4'
const DECK_STAGE_BAND = 'dark scheme-stage overflow-x-clip bg-stage rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const DECK_FLOAT_TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-10'

const BAND_WITH_TRAY = 'px-4 pt-4 pb-14 md:px-10 md:pt-8 md:pb-20'
const BAND_COMPACT = 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-10'

export function DeckMist() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-120 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
}

export function DeckStageFrame({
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
    <div className={cn(DECK_STAGE_COLUMN, columnClassName)}>
      <div data-part="band" className={cn(DECK_STAGE_BAND, hasTray ? BAND_WITH_TRAY : BAND_COMPACT, bandClassName)}>
        {children}
      </div>
      {hasTray ? <div className={DECK_FLOAT_TRAY}>{tray}</div> : null}
    </div>
  )
}

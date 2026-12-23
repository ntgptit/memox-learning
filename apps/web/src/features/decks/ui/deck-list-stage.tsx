import { DownloadIcon, PlusIcon } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { DeckAreaTabs } from './deck-area-tabs'

const BAND_TRAY = 'px-4 pt-4 pb-10 md:px-10 md:pt-7 md:pb-16'
const BAND_COMPACT = 'px-4 pt-5 md:px-10 md:pt-8'

function DeckListActions() {
  const t = useT()
  const icon = buttonVariants({ variant: 'quiet', size: 'icon', className: 'lg:hidden' })
  return (
    <div className="flex items-center gap-1 md:gap-2">
      <AppLink to="/decks/import" aria-label={t('deck.home.importShort')} className={icon}>
        <DownloadIcon aria-hidden="true" />
      </AppLink>
      <AppLink to="/decks/new" aria-label={t('deck.home.createShort')} className={icon}>
        <PlusIcon aria-hidden="true" />
      </AppLink>
      <AppLink data-part="ph/cl/btn-2" to="/decks/import" className={buttonVariants({ variant: 'outline', className: 'max-lg:hidden' })}>
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        {t('deck.home.importShort')}
      </AppLink>
      <AppLink data-part="ph/cl/btn-3" to="/decks/new" className={buttonVariants({ variant: 'outline', className: 'max-lg:hidden' })}>
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {t('deck.home.createShort')}
      </AppLink>
    </div>
  )
}

export function DeckListStageContent({
  current = 'mine',
  showSummary,
  rootCount,
  lead,
  hasTray,
}: {
  current?: 'mine' | 'curated'
  showSummary: boolean
  rootCount: number
  lead?: string
  hasTray: boolean
}) {
  const t = useT()
  return (
    <div className={cn(hasTray ? BAND_TRAY : BAND_COMPACT)}>
      <header data-part="ph" className="flex flex-wrap items-center gap-x-4 gap-y-3 md:gap-6">
        <h1 data-part="ph/h1" className="type-title text-foreground max-md:sr-only">
          {t('deck.home.title')}
        </h1>
        <DeckAreaTabs current={current} />
        {current === 'mine' ? (
          <div data-part="ph/cl" className="ml-auto">
            <DeckListActions />
          </div>
        ) : null}
      </header>
      {showSummary || lead !== undefined ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 md:mt-5">
          <p data-part={lead !== undefined ? 'lead' : undefined} className={cn('max-w-3xl type-body text-muted-foreground', lead === undefined && 'max-md:hidden')}>
            {lead ?? t('deck.home.stageLead')}
          </p>
          {showSummary ? (
            <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-card px-3 py-1 type-label tabular-nums text-muted-foreground">
              {t('deck.home.stageCount', { count: rootCount })}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

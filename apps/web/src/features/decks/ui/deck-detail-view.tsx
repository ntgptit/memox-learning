import { ChevronLeftIcon, FolderPlusIcon, ListFilterIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, HUB_STAGE_BLOCK, HUB_STAGE_LIFT, HubStageWatermark, ROW_LIST } from '@/shared/ui'

import type { DeckNode } from '../domain/deck-list-model'

import { DeckCoverTile } from './deck-cover-tile'
import { DeckTile } from './deck-tile'

export { DeckDetailHeader, type DeckDetailHeaderProps } from './deck-detail-header'

const BODY_COLUMN = '@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-6 md:gap-8 md:px-6 md:pt-8'
const COVER_GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4 large-type:md:grid-cols-2 large-type:lg:grid-cols-3'

function DeckPageFrame({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col bg-background pb-14 md:pb-16">{children}</div>
}

export interface DeckSubDecksProps {
  decks: readonly DeckNode[]
  total: number
  coverTerms?: ReadonlyMap<string, readonly string[]>
  renderMenu?: (deck: DeckNode) => ReactNode
  controls?: ReactNode
}

export function DeckSubDecks({ decks, total, renderMenu, controls }: DeckSubDecksProps) {
  const t = useT()
  const covers = useFormFactor() === 'desktop'
  return (
    <div className={BODY_COLUMN}>
      <section data-part="sec" aria-labelledby="deck-children-title" className="flex flex-col gap-6">
        <div data-part="sec/head" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 id="deck-children-title" className="type-heading text-foreground">
            {t('deck.home.subDecks', { count: total })}
          </h2>
          {controls === undefined || controls === null ? null : <div className="min-w-0 md:basis-full">{controls}</div>}
        </div>
        {decks.length === 0 ? (
          <Empty className="py-6 md:py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListFilterIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('deck.filter.empty')}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul aria-label={t('deck.home.subTitle')} className={covers ? COVER_GRID : ROW_LIST}>
            {decks.map((child, index) => {
              const part = `g4/cvw${index === 0 ? '' : `-${index + 1}`}`
              return covers ? (
                <DeckCoverTile key={child.id} deck={child} part={part} menu={renderMenu?.(child)} />
              ) : (
                <DeckTile key={child.id} flat deck={child} part={part} menu={renderMenu?.(child)} />
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export function DeckDetailEmpty({ deckId }: { deckId: string }) {
  const t = useT()
  return (
    <div className={BODY_COLUMN}>
      <Empty className="py-6 md:py-10">
        <EmptyHeader>
          <EmptyMedia>
            <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-DECK-DETAIL-EMPTY']} seed="ST-C-DECK-DETAIL-EMPTY" className="size-28" />
          </EmptyMedia>
          <EmptyTitle>{t('card.list.emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('card.list.emptyBody')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center">
          <AppLink to="/decks/new" search={{ parent: deckId }} className={buttonVariants({ variant: 'outline' })}>
            <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('deck.manage.addSub')}
          </AppLink>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function StatusBackLink() {
  const t = useT()
  return (
    <AppLink to="/decks" className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {t('deck.home.title')}
    </AppLink>
  )
}

export function DeckDetailStatus({ status }: { status: 'loading' | 'error' | 'missing' }) {
  const t = useT()
  if (status === 'loading') {
    return (
      <DeckPageFrame>
        <div data-launch-state="loading" aria-busy="true" className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 md:gap-8 md:px-6 md:pt-5">
          <p role="status" aria-busy="true" aria-label={t('common.loading')} className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <StatusBackLink />
          <div className={HUB_STAGE_LIFT}>
            <div data-part="band" aria-hidden="true" className={HUB_STAGE_BLOCK}>
              <HubStageWatermark />
              <div className="relative flex flex-col gap-4 px-5 py-5 md:gap-5 md:px-10 md:py-8">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-12 w-44" />
              </div>
            </div>
          </div>
          <ul aria-hidden="true" className={ROW_LIST}>
            {[0, 1, 2].map((index) => (
              <li key={index} className="flex min-h-18 items-center gap-4 py-3">
                <Skeleton className="h-6 w-12" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </DeckPageFrame>
    )
  }
  return (
    <DeckPageFrame>
      <div className="@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 md:px-6 md:pt-6">
        <StatusBackLink />
        <div className="flex flex-col gap-4">
          <Alert variant={status === 'error' ? 'destructive' : 'default'}>
            <AlertTitle>{status === 'error' ? t('deck.list.errorTitle') : t('deck.page.missingTitle')}</AlertTitle>
            <AlertDescription>{status === 'error' ? t('deck.list.errorBody') : t('deck.detail.notFound')}</AlertDescription>
          </Alert>
          <AppLink to="/decks" className={buttonVariants({ variant: 'outline', className: 'self-start' })}>
            {t('deck.home.title')}
          </AppLink>
        </div>
      </div>
    </DeckPageFrame>
  )
}

export { DeckPageFrame }

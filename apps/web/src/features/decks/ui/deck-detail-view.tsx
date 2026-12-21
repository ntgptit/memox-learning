import { ChevronLeftIcon, FolderPlusIcon, ListFilterIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, CoverIllustration, DECK_TILE_GRID, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import type { DeckNode } from '../domain/deck-list-model'

import { DECK_BENTO_CARD, DECK_PAGE_SHELL, DeckMist } from './deck-blocks'
import { DeckTile } from './deck-tile'

export { DeckDetailHeader, type DeckDetailHeaderProps } from './deck-detail-header'

const BODY_COLUMN = 'relative mx-auto flex w-full max-w-312 flex-col gap-8 px-4 pt-8 md:gap-10 md:px-6 md:pt-10'

function DeckPageFrame({ children }: { children: ReactNode }) {
  return (
    <div className={DECK_PAGE_SHELL}>
      <DeckMist />
      {children}
    </div>
  )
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
  return (
    <div className={BODY_COLUMN}>
      <section data-part="sec" aria-labelledby="deck-children-title" className="flex flex-col gap-8">
        <div data-part="sec/head" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 id="deck-children-title" className="type-heading text-foreground">
            {t('deck.home.subDecks', { count: total })}
          </h2>
          {controls === undefined || controls === null ? null : <div className="min-w-0 md:basis-full">{controls}</div>}
        </div>
        {decks.length === 0 ? (
          <div className={DECK_BENTO_CARD}>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ListFilterIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('deck.filter.empty')}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ul aria-label={t('deck.home.subTitle')} className={DECK_TILE_GRID}>
            {decks.map((child) => (
              <DeckTile key={child.id} deck={child} menu={renderMenu?.(child)} />
            ))}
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
      <div className={DECK_BENTO_CARD}>
        <Empty>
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
  return (
    <DeckPageFrame>
      <div className="relative mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-4 md:px-6 md:pt-6">
        <StatusBackLink />
        {status === 'loading' ? (
          <div aria-busy="true" className={cn(DECK_BENTO_CARD, 'flex flex-col gap-6 lg:flex-row lg:gap-8')}>
            <p role="status" aria-busy="true" aria-label={t('common.loading')} className="sr-only type-meta">
              {t('common.loading')}
            </p>
            <Skeleton className="aspect-7/5 md:w-72" />
            <div className="flex flex-1 flex-col gap-4">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-12 w-60" />
            </div>
          </div>
        ) : (
          <div className={cn(DECK_BENTO_CARD, 'flex flex-col gap-4')}>
            <Alert variant={status === 'error' ? 'destructive' : 'default'}>
              <AlertTitle>{status === 'error' ? t('deck.list.errorTitle') : t('deck.page.missingTitle')}</AlertTitle>
              <AlertDescription>{status === 'error' ? t('deck.list.errorBody') : t('deck.detail.notFound')}</AlertDescription>
            </Alert>
            <AppLink to="/decks" className={buttonVariants({ variant: 'outline', className: 'self-start' })}>
              {t('deck.home.title')}
            </AppLink>
          </div>
        )}
      </div>
    </DeckPageFrame>
  )
}

export { DeckPageFrame }

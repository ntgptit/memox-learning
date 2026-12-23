import { ChevronLeftIcon, FolderPlusIcon, ListFilterIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, BentoGrid, CoverIllustration, EMPTY_STATE_ILLUSTRATION, SectionSurface, StagePageShell } from '@/shared/ui'

import type { DeckNode } from '../domain/deck-list-model'

import { DECK_PAGE_SHELL, DeckMist } from './deck-blocks'
import { DeckTile } from './deck-tile'

export { DeckDetailHeader, type DeckDetailHeaderProps } from './deck-detail-header'

const BODY_COLUMN = '@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-8 px-4 pt-8 md:gap-10 md:px-6 md:pt-10'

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
          <SectionSurface className="p-5 md:p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ListFilterIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('deck.filter.empty')}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </SectionSurface>
        ) : (
          <BentoGrid as="ul" columns={3} aria-label={t('deck.home.subTitle')}>
            {decks.map((child) => (
              <DeckTile key={child.id} deck={child} menu={renderMenu?.(child)} />
            ))}
          </BentoGrid>
        )}
      </section>
    </div>
  )
}

export function DeckDetailEmpty({ deckId }: { deckId: string }) {
  const t = useT()
  return (
    <div className={BODY_COLUMN}>
      <SectionSurface className="p-5 md:p-6">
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
      </SectionSurface>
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
      <StagePageShell
        surface="stage"
        launchState="loading"
        ariaBusy
        bandClassName="px-4 pt-4 pb-14 md:px-10 md:pt-8 md:pb-20"
        band={
          <div className="flex flex-col gap-3 md:gap-4">
            <StatusBackLink />
            <div aria-hidden="true" className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:items-start lg:gap-x-6 lg:gap-y-0">
              <Skeleton className="aspect-7/5 w-48 md:w-72 lg:w-auto" />
              <div className="flex min-w-0 flex-1 flex-col gap-3 lg:col-span-3">
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            </div>
          </div>
        }
        tray={
          <SectionSurface surface="tray" className="flex flex-col gap-4 p-5 md:p-6">
            <Skeleton aria-hidden="true" className="h-12 w-full" />
          </SectionSurface>
        }
        bodyClassName="gap-8 pt-8 md:gap-10 md:pt-10"
      >
        <div aria-busy="true">
          <p role="status" aria-busy="true" aria-label={t('common.loading')} className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <SectionSurface className="flex flex-col gap-3 p-5 md:p-6">
            <Skeleton aria-hidden="true" className="h-14 w-full" />
            <Skeleton aria-hidden="true" className="h-14 w-full" />
          </SectionSurface>
        </div>
      </StagePageShell>
    )
  }
  return (
    <DeckPageFrame>
      <div className="@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 md:px-6 md:pt-6">
        <StatusBackLink />
        <SectionSurface className="flex flex-col gap-4 p-5 md:p-6">
          <Alert variant={status === 'error' ? 'destructive' : 'default'}>
            <AlertTitle>{status === 'error' ? t('deck.list.errorTitle') : t('deck.page.missingTitle')}</AlertTitle>
            <AlertDescription>{status === 'error' ? t('deck.list.errorBody') : t('deck.detail.notFound')}</AlertDescription>
          </Alert>
          <AppLink to="/decks" className={buttonVariants({ variant: 'outline', className: 'self-start' })}>
            {t('deck.home.title')}
          </AppLink>
        </SectionSurface>
      </div>
    </DeckPageFrame>
  )
}

export { DeckPageFrame }

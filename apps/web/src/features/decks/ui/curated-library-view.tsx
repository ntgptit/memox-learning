import { ChevronRightIcon, ListFilterIcon } from 'lucide-react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { AppLink, CoverIllustration, DeckCover, DeckCoverCaption, DeckCoverThumb, EMPTY_STATE_ILLUSTRATION, ROW_LIST } from '@/shared/ui'

import type { CuratedTile } from '../screens/curated-model'

import { DeckHubBar, DeckHubHead } from './deck-hub-head'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)
const ALL = '__all'
const COVER_GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4 large-type:md:grid-cols-2 large-type:lg:grid-cols-3'

export interface CuratedLibraryViewProps {
  status: 'loading' | 'error' | 'ready'
  offline: boolean
  onRetry: () => void
  tiles: readonly CuratedTile[]
  tags: readonly string[]
  tag: string | null
  onTagChange: (tag: string | null) => void
}

function CuratedRow({ tile, part }: { tile: CuratedTile; part: string }) {
  const t = useT()
  return (
    <li className="min-w-0">
      <AppLink
        to="/curated/$deckId"
        params={{ deckId: tile.id }}
        data-part={part}
        aria-label={t('curated.summary', { name: tile.title, count: tile.cardCount })}
        className="flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3.5"
      >
        <div className="shrink-0" {...sharedObjectProps(deckCoverTransitionName(tile.id), [`/curated/${tile.id}`])}>
          <DeckCoverThumb size="lg" kind="curated" part={`${part}/cv`} illustration={{ seed: tile.id }} />
        </div>
        <div data-slot="deck-tile-body" className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-h-6 items-center justify-between gap-2">
            <p data-part={`${part}/cv-t`} data-free-name="" className="min-w-0 flex-1 truncate text-foreground type-item">
              {tile.title}
            </p>
            {tile.newer || tile.added ? (
              <Badge variant={tile.newer ? 'accent' : 'secondary'} className="shrink-0">
                {t(tile.newer ? 'curated.newerVersion' : 'curated.added')}
              </Badge>
            ) : null}
          </div>
          <p data-part={`${part}/cv-s`} className="truncate text-muted-foreground type-meta">
            {tile.pair ? `${tile.pair} · ` : null}
            {t('curated.cardCount', { count: tile.cardCount })}
          </p>
        </div>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

function CuratedCoverTile({ tile, part }: { tile: CuratedTile; part: string }) {
  const t = useT()
  const summary = tile.pair ? `${tile.pair} · ${t('curated.cardCount', { count: tile.cardCount })}` : t('curated.cardCount', { count: tile.cardCount })
  const statusBadge = tile.newer ? t('curated.newerVersion') : tile.added ? t('curated.added') : undefined
  return (
    <li className="relative min-w-0">
      <AppLink
        to="/curated/$deckId"
        params={{ deckId: tile.id }}
        data-part={part}
        data-main=""
        aria-label={t('curated.summary', { name: tile.title, count: tile.cardCount })}
        className="flex min-w-0 flex-col rounded-3xl"
      >
        <div {...sharedObjectProps(deckCoverTransitionName(tile.id), [`/curated/${tile.id}`])}>
          <DeckCover kind="curated" size="tile" part={part} dueBadge={statusBadge} reserveTopRow illustration={{ seed: tile.id }} />
        </div>
        <DeckCoverCaption name={tile.title} summary={summary} learnedPercent={0} part={part} />
      </AppLink>
    </li>
  )
}

function CuratedSkeleton({ covers }: { covers: boolean }) {
  if (covers) {
    return (
      <ul aria-hidden="true" className={COVER_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <li key={index} className="flex flex-col gap-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul aria-hidden="true" className={ROW_LIST}>
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className="flex min-h-20 items-center gap-3.5 py-3.5">
          <Skeleton className="size-16" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Body({ props, covers }: { props: CuratedLibraryViewProps; covers: boolean }) {
  const t = useT()
  if (props.status === 'loading') {
    return (
      <div aria-busy="true">
        <p role="status" className="sr-only type-meta">
          {t('common.loading')}
        </p>
        <CuratedSkeleton covers={covers} />
      </div>
    )
  }
  if (props.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('curated.errorTitle')}</AlertTitle>
        <AlertDescription>{t(props.offline ? 'curated.errorOffline' : 'curated.errorBody')}</AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={props.onRetry}>
            {t('common.retry')}
          </Button>
        </AlertAction>
      </Alert>
    )
  }
  if (props.tiles.length === 0) {
    if (props.tag !== null) {
      return (
        <Empty className="py-6 md:py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ListFilterIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t('deck.filter.empty')}</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => props.onTagChange(null)}>
              {t('deck.filter.reset')}
            </Button>
          </EmptyContent>
        </Empty>
      )
    }
    return (
      <Empty className="py-6 md:py-10">
        <EmptyHeader>
          <EmptyMedia>
            <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-CURATED-LIBRARY-EMPTY']} seed="ST-C-CURATED-LIBRARY-EMPTY" className="size-28" />
          </EmptyMedia>
          <EmptyTitle>{t('curated.emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('curated.emptyBody')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <ul data-part="g4" aria-label={t('curated.title')} className={covers ? COVER_GRID : ROW_LIST}>
      {props.tiles.map((tile, index) => {
        const part = `g4/${nth('cvw', index)}`
        return covers ? <CuratedCoverTile key={tile.id} tile={tile} part={part} /> : <CuratedRow key={tile.id} tile={tile} part={part} />
      })}
    </ul>
  )
}

export function CuratedLibraryView(props: CuratedLibraryViewProps) {
  const t = useT()
  const covers = useFormFactor() === 'desktop'
  return (
    <div data-launch-state={props.status} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        {covers ? (
          <div className="flex flex-col gap-3">
            <DeckHubHead current="curated" />
            <p data-part="lead" className="max-w-3xl type-body text-muted-foreground">
              {t('curated.description')}
            </p>
          </div>
        ) : (
          <>
            <h1 data-part="ph/h1" className="type-display sr-only">
              {t('deck.home.title')}
            </h1>
            <DeckHubBar current="curated" showAdd={false} />
          </>
        )}
        <section aria-label={t('curated.title')} className="flex min-w-0 flex-col gap-4 md:gap-5">
          {props.status === 'ready' && props.tags.length > 0 ? (
            <div data-part="cl" data-filter-bar="" className="flex flex-wrap items-center gap-3">
              <ToggleGroup
                aria-label={t('curated.tagLabel')}
                value={[props.tag ?? ALL]}
                onValueChange={(value: string[]) => {
                  if (value[0] !== undefined) props.onTagChange(value[0] === ALL ? null : value[0])
                }}
                className="flex-wrap"
              >
                {[ALL, ...props.tags].map((tag, index) => (
                  <ToggleGroupItem key={tag} value={tag} data-part={`cl/${nth('chip', index)}`}>
                    {tag === ALL ? t('curated.tagAll') : tag}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ) : null}
          <Body props={props} covers={covers} />
        </section>
      </div>
    </div>
  )
}

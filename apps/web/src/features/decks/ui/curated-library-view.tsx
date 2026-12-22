import { ChevronRightIcon, ListFilterIcon } from 'lucide-react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import {
  AppLink,
  BentoGrid,
  CoverIllustration,
  DECK_TILE_SURFACE,
  DeckCoverThumb,
  EMPTY_STATE_ILLUSTRATION,
  SectionSurface,
  StagePageShell,
  sectionSurfaceClassName,
} from '@/shared/ui'

import type { CuratedTile } from '../screens/curated-model'

import { DeckListStageContent } from './deck-list-stage'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)
const ALL = '__all'

export interface CuratedLibraryViewProps {
  status: 'loading' | 'error' | 'ready'
  offline: boolean
  onRetry: () => void
  tiles: readonly CuratedTile[]
  tags: readonly string[]
  tag: string | null
  onTagChange: (tag: string | null) => void
}

function Tile({ tile, part }: { tile: CuratedTile; part: string }) {
  const t = useT()
  return (
    <li className="@container flex h-full min-w-0 flex-col">
      <AppLink
        to="/curated/$deckId"
        params={{ deckId: tile.id }}
        data-part={part}
        aria-label={t('curated.summary', { name: tile.title, count: tile.cardCount })}
        className={DECK_TILE_SURFACE}
      >
        <div className="shrink-0" {...sharedObjectProps(deckCoverTransitionName(tile.id), [`/curated/${tile.id}`])}>
          <DeckCoverThumb size="lg" kind="curated" part={`${part}/cv`} illustration={{ seed: tile.id }} />
        </div>
        <div data-slot="deck-tile-body" className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex min-h-7 items-center justify-between gap-2">
            <span data-part={`${part}/cv-t`} data-free-name="" className="min-w-0 flex-1 truncate text-foreground type-item">
              {tile.title}
            </span>
            {tile.newer || tile.added ? (
              <Badge variant={tile.newer ? 'accent' : 'secondary'} className="shrink-0">
                {t(tile.newer ? 'curated.newerVersion' : 'curated.added')}
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span data-part={`${part}/cv-s`} className="min-w-0 truncate text-muted-foreground type-meta">
              {tile.pair ? `${tile.pair} · ` : null}
              {t('curated.cardCount', { count: tile.cardCount })}
            </span>
            <span aria-hidden="true" data-part={`${part}/more`} className="inline-flex shrink-0 items-center gap-0.5 text-link type-label">
              {t('curated.view')}
              <ChevronRightIcon className="size-4" />
            </span>
          </div>
        </div>
      </AppLink>
    </li>
  )
}

function Body(props: CuratedLibraryViewProps) {
  const t = useT()
  if (props.status === 'loading') {
    return (
      <div aria-busy="true">
        <p role="status" className="sr-only type-meta">
          {t('common.loading')}
        </p>
        <BentoGrid as="ul" columns={3} aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <li
              key={index}
              data-slot="section-surface"
              data-surface="raised"
              className={sectionSurfaceClassName({ density: 'compact', radius: 'lg', className: 'flex items-center gap-3.5 p-3.5' })}
            >
              <div className="shrink-0 overflow-hidden rounded-2xl">
                <Skeleton className="size-15" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </li>
          ))}
        </BentoGrid>
      </div>
    )
  }
  if (props.status === 'error') {
    return (
      <SectionSurface className="p-5 md:p-6">
        <Alert variant="destructive">
          <AlertTitle>{t('curated.errorTitle')}</AlertTitle>
          <AlertDescription>{t(props.offline ? 'curated.errorOffline' : 'curated.errorBody')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </SectionSurface>
    )
  }
  if (props.tiles.length === 0) {
    if (props.tag !== null) {
      return (
        <SectionSurface className="p-5 md:p-6">
          <Empty>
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
        </SectionSurface>
      )
    }
    return (
      <SectionSurface className="p-5 md:p-6">
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-CURATED-LIBRARY-EMPTY']} seed="ST-C-CURATED-LIBRARY-EMPTY" className="size-28" />
            </EmptyMedia>
            <EmptyTitle>{t('curated.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('curated.emptyBody')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </SectionSurface>
    )
  }
  return (
    <BentoGrid as="ul" columns={3} part="g4" aria-label={t('curated.title')}>
      {props.tiles.map((tile, index) => (
        <Tile key={tile.id} tile={tile} part={`g4/${nth('cvw', index)}`} />
      ))}
    </BentoGrid>
  )
}

export function CuratedLibraryView(props: CuratedLibraryViewProps) {
  const t = useT()
  return (
    <StagePageShell
      launchState={props.status}
      band={
        <DeckListStageContent
          current="curated"
          showSummary={props.status === 'ready' && props.tiles.length > 0}
          rootCount={props.tiles.length}
          lead={t('curated.description')}
          hasTray={false}
        />
      }
      bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
    >
      {props.status === 'ready' && props.tags.length > 0 ? (
        <SectionSurface data-part="cl" data-filter-bar="" density="compact" radius="lg" className="px-4 py-3 md:w-fit md:px-5">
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
        </SectionSurface>
      ) : null}
      <Body {...props} />
    </StagePageShell>
  )
}

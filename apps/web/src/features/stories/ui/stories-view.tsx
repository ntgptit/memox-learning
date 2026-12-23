import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, ReadHubSwitcher, SectionSurface, StagePageShell } from '@/shared/ui'

import type { CatalogueFilter } from '../domain/story-catalogue'
import type { StoriesModel } from '../screens/stories-model'

import { DRAFT_VARIANT, StoriesDraft } from './stories-draft'
import { StoriesHero } from './stories-hero'
import { StoryFilterSheet } from './story-filter-sheet'
import { StoryShelfGrid, StoryShelfLink } from './story-shelf'
import { STAGE_PILL } from './story-stage'

const ALL_LEVELS = 'all'
const LIBRARY_ROW = 5

export interface StoriesViewProps {
  status: 'loading' | 'error' | 'ready'
  model: StoriesModel | null
  tab: 'all' | 'library'
  onFilterChange: (filter: CatalogueFilter) => void
  onClear: () => void
  onRetry: () => void
}

const partOf = (shelf: string, index: number) => `${shelf}/bkw${index === 0 ? '' : `-${index + 1}`}`

function StoriesSkeleton({ header }: { header: ReactNode }) {
  const t = useT()
  return (
    <StagePageShell
      tone="story"
      launchState="loading"
      ariaBusy
      band={
        <div>
          {header}
          <div className="flex flex-col gap-5 px-4 pt-3 pb-6 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12">
            <Skeleton className="hidden h-84 w-60 shrink-0 md:block" />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-9 w-3/4 md:h-12" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-12 w-44" />
            </div>
          </div>
        </div>
      }
      bodyClassName="gap-8 pt-8 md:pt-12"
    >
      <SectionSurface role="status" aria-busy="true" aria-label={t('common.loading')} className="rounded-4xl p-5 md:p-6">
        <ul aria-hidden="true" className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-6 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((index) => (
            <li key={index} className="flex flex-col gap-3">
              <Skeleton className="aspect-5/7" />
              <Skeleton className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      </SectionSurface>
    </StagePageShell>
  )
}

function StoriesCatalogueStage({ libraryCount, catalogueCount, header, showPills = true }: { libraryCount: number; catalogueCount: number; header?: ReactNode; showPills?: boolean }) {
  const t = useT()
  return (
    <section aria-labelledby="stories-catalogue-title">
      {header}
      <div className={cn('flex flex-col gap-4 px-4 pb-6 md:px-10 md:pt-8 md:pb-10', header === undefined ? 'pt-5' : 'pt-3')}>
        <h1 id="stories-catalogue-title" className="type-display text-foreground max-md:sr-only">
          {t('story.catalogue.title')}
        </h1>
        <p className="max-w-2xl text-muted-foreground type-lead">{t('story.catalogue.stageLead')}</p>
        {showPills ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className={STAGE_PILL}>{t('story.catalogue.libraryCount', { count: libraryCount })}</span>
            <span className={STAGE_PILL}>{t('story.catalogue.totalCount', { count: catalogueCount })}</span>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function SectionHead({ id, part, title, hint, action }: { id: string; part: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div data-part={part} className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} data-part={`${part}/h2`} className="type-heading text-foreground">
          {title}
        </h2>
        {hint === undefined ? null : (
          <p data-part={`${part}/meta`} className="text-muted-foreground type-meta">
            {hint}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

function LibrarySection({ model }: { model: StoriesModel }) {
  const t = useT()
  const more =
    model.library.length === 0 ? undefined : (
      <AppLink data-part="sh/more" to="/stories" search={{ tab: 'library' }} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-link type-label hover:underline">
        {t('story.library.all', { count: model.library.length })}
        <ChevronRightIcon aria-hidden="true" className="size-4" />
      </AppLink>
    )
  return (
    <section aria-labelledby="stories-library" className="flex min-w-0 flex-col gap-4 md:gap-6">
      <SectionHead id="stories-library" part="sh" title={t('story.tab.library')} hint={t('story.library.hint')} action={more} />
      {model.library.length === 0 ? (
        <SectionSurface className="rounded-4xl p-6 md:p-8">
          <p className="text-muted-foreground type-body">{t('story.library.emptyBody')}</p>
        </SectionSurface>
      ) : (
        <ul data-part="books" aria-label={t('story.tab.library')} className="-mx-4 flex scrollbar-none gap-4 overflow-x-auto px-4 pt-2 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0 md:pt-0 lg:grid-cols-5">
          {model.library.map((story, index) => (
            <StoryShelfLink key={story.id} part={partOf('books', index)} story={story} className={cn('w-30 large-type:max-md:w-44 shrink-0 md:w-auto', index >= LIBRARY_ROW && 'md:hidden')} />
          ))}
        </ul>
      )}
    </section>
  )
}

function DiscoverSection({ model, onFilterChange, onClear }: { model: StoriesModel; onFilterChange: StoriesViewProps['onFilterChange']; onClear: () => void }) {
  const t = useT()
  const { filter } = model
  const sheet = <StoryFilterSheet filter={filter} activeCount={model.sheetFilterCount} tags={model.tags} languages={model.languages} onFilterChange={onFilterChange} onClear={onClear} />
  return (
    <section aria-labelledby="stories-discover" className="flex min-w-0 flex-col gap-4 md:gap-6">
      <SectionHead id="stories-discover" part="sh-2" title={t('story.discover.title')} action={model.levels.length === 0 ? sheet : undefined} />
      {model.levels.length === 0 ? null : (
        <SectionSurface radius="lg" data-filter-bar="" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-5 md:py-3">
          <ToggleGroup
            data-part="cl"
            aria-label={t('story.filter.level')}
            value={[filter.levelTagId ?? ALL_LEVELS]}
            onValueChange={(value: string[]) => value[0] !== undefined && onFilterChange({ ...filter, levelTagId: value[0] === ALL_LEVELS ? null : value[0] })}
            className="min-w-0 max-w-full flex-wrap"
          >
            <ToggleGroupItem data-part="cl/chip" value={ALL_LEVELS}>
              {t('story.filter.allLevels')}
            </ToggleGroupItem>
            {model.levels.map((level, index) => (
              <ToggleGroupItem key={level.id} data-part={`cl/chip-${index + 2}`} value={level.id}>
                {level.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {sheet}
        </SectionSurface>
      )}
      {model.discover.length === 0 ? (
        <SectionSurface className="rounded-4xl p-6 md:p-10">
          <Empty className="p-0 md:p-0">
            <EmptyHeader>
              <EmptyTitle>{t('story.catalogue.noMatchTitle')}</EmptyTitle>
              <EmptyDescription>{t('story.catalogue.noMatchBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={onClear}>
                {t('story.filter.clear')}
              </Button>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : (
        <StoryShelfGrid part="books-2" label={t('story.discover.title')} className="pt-2">
          {model.discover.map((story, index) => (
            <StoryShelfLink key={story.id} part={partOf('books-2', index)} story={story} />
          ))}
        </StoryShelfGrid>
      )}
    </section>
  )
}

function LibraryPage({ model }: { model: StoriesModel }) {
  const t = useT()
  return (
    <StagePageShell
      tone="story"
      launchState="ready"
      band={
        <section aria-labelledby="stories-library-page" className="flex flex-col gap-3 px-4 pt-4 pb-6 md:gap-4 md:px-10 md:pt-8 md:pb-10">
          <AppLink to="/stories" className="inline-flex min-h-11 items-center gap-1 self-start text-muted-foreground type-label hover:text-foreground">
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            {t('story.catalogue.title')}
          </AppLink>
          <h1 id="stories-library-page" className="type-title text-foreground">
            {t('story.tab.library')}
          </h1>
          <p className="max-w-2xl text-muted-foreground type-lead">{t('story.library.hint')}</p>
          <span className={STAGE_PILL}>{t('story.catalogue.libraryCount', { count: model.library.length })}</span>
        </section>
      }
      bodyClassName="gap-8 pt-8 md:pt-12"
    >
      {model.library.length === 0 ? (
        <SectionSurface className="rounded-4xl p-6 md:p-10">
          <Empty className="p-0 md:p-0">
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-STORIES-LIBRARY-EMPTY']} seed="ST-C-STORIES-LIBRARY-EMPTY" className="size-28" />
              </EmptyMedia>
              <EmptyTitle>{t('story.library.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('story.library.emptyBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/stories" className={buttonVariants({ size: 'lg' })}>
                {t('story.library.browse')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : (
        <StoryShelfGrid label={t('story.tab.library')} className="pt-2">
          {model.library.map((story) => (
            <StoryShelfLink key={story.id} story={story} />
          ))}
        </StoryShelfGrid>
      )}
    </StagePageShell>
  )
}

export function StoriesView({ status, model, tab, onFilterChange, onClear, onRetry }: StoriesViewProps) {
  const t = useT()
  const stageSwitcher = (
    <ReadHubSwitcher active="stories" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="pt-2.5 pb-0" />
  )
  if (status === 'error') {
    return (
      <StagePageShell
        tone="story"
        launchState="error"
        band={<StoriesCatalogueStage libraryCount={0} catalogueCount={0} header={stageSwitcher} showPills={false} />}
        bodyClassName="pt-6 md:pt-8"
      >
        <SectionSurface className="rounded-4xl p-5 md:p-6">
          <Alert variant="destructive">
            <AlertTitle>{t('story.error.title')}</AlertTitle>
            <AlertDescription>{t('story.error.body')}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        </SectionSurface>
      </StagePageShell>
    )
  }
  if (status === 'loading' || model === null) return <StoriesSkeleton header={stageSwitcher} />
  if (model.catalogueCount === 0) {
    return (
      <StagePageShell
        tone="story"
        launchState="ready"
        band={<StoriesCatalogueStage libraryCount={0} catalogueCount={0} header={stageSwitcher} showPills={false} />}
        bodyClassName="pt-6 md:pt-10"
      >
        <SectionSurface className="rounded-4xl p-6 md:p-10">
          <Empty className="p-0 md:p-0">
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-STORIES-EMPTY']} seed="ST-C-STORIES-EMPTY" className="size-28" />
              </EmptyMedia>
              <EmptyTitle>{t('story.catalogue.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('story.catalogue.emptyBody')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SectionSurface>
      </StagePageShell>
    )
  }
  if (tab === 'library') return <LibraryPage model={model} />
  const hero = model.hero !== null && model.hero.reading !== null ? { ...model.hero, reading: model.hero.reading } : null
  if (hero !== null && DRAFT_VARIANT !== 'now') return <StoriesDraft model={model} hero={hero} onFilterChange={onFilterChange} onClear={onClear} />
  return (
    <StagePageShell
      tone="story"
      launchState="ready"
      band={
        hero === null ? (
          <StoriesCatalogueStage libraryCount={model.library.length} catalogueCount={model.catalogueCount} header={stageSwitcher} />
        ) : (
          <StoriesHero story={hero} header={stageSwitcher} />
        )
      }
      bodyClassName="gap-12 pt-8 md:gap-16 md:pt-12"
    >
      <LibrarySection model={model} />
      <DiscoverSection model={model} onFilterChange={onFilterChange} onClear={onClear} />
    </StagePageShell>
  )
}

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, ReadHubSwitcher, ROW_LIST, StagePageShell } from '@/shared/ui'

import type { CatalogueFilter } from '../domain/story-catalogue'
import type { StoriesModel, StoryShelfItem } from '../screens/stories-model'

import { StoriesHubStage, StoriesHubStageSkeleton } from './stories-hub-stage'
import { StoryFilterSheet } from './story-filter-sheet'
import { StoryRow, StoryRowList } from './story-row'
import { STORY_COVER_GRID, StoryShelfGrid, StoryShelfLink } from './story-shelf'
import { STAGE_PILL } from './story-stage'

const ALL_LEVELS = 'all'
const LIBRARY_ROWS = 3
const LIBRARY_COVERS = 7
const LIBRARY_COVERS_MD = 4
const LIBRARY_COVERS_LG = 5
const SECTION = 'flex min-w-0 flex-col gap-4 md:gap-6'

export interface StoriesViewProps {
  status: 'loading' | 'error' | 'ready'
  model: StoriesModel | null
  tab: 'all' | 'library'
  onFilterChange: (filter: CatalogueFilter) => void
  onClear: () => void
  onRetry: () => void
}

const partOf = (shelf: string, index: number) => `${shelf}/bkw${index === 0 ? '' : `-${index + 1}`}`

function hiddenBelow(index: number): string | undefined {
  if (index >= LIBRARY_COVERS_LG) return 'max-xl:hidden'
  return index >= LIBRARY_COVERS_MD ? 'max-lg:hidden' : undefined
}

function StoryList({ stories, covers, label, part, shownInOneRow = false }: { stories: readonly StoryShelfItem[]; covers: boolean; label: string; part: string; shownInOneRow?: boolean }) {
  if (!covers) {
    return (
      <StoryRowList part={part} label={label}>
        {stories.map((story, index) => (
          <StoryRow key={story.id} part={partOf(part, index)} story={story} />
        ))}
      </StoryRowList>
    )
  }
  return (
    <StoryShelfGrid part={part} label={label}>
      {stories.map((story, index) => (
        <StoryShelfLink key={story.id} part={partOf(part, index)} story={story} className={shownInOneRow ? hiddenBelow(index) : undefined} />
      ))}
    </StoryShelfGrid>
  )
}

function StoryListSkeleton({ covers }: { covers: boolean }) {
  if (covers) {
    return (
      <ul aria-hidden="true" className={STORY_COVER_GRID}>
        {[0, 1, 2, 3, 4].map((index) => (
          <li key={index} className="flex flex-col gap-3">
            <Skeleton className="aspect-5/7" />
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
        <li key={index} className="flex min-h-20 items-center gap-3.5 py-3">
          <Skeleton className="h-15.5 w-11.5" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function SectionHead({ id, part, title, hint, action }: { id: string; part: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div data-part={part} className="flex items-baseline justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} data-part={`${part}/h2`} className="type-heading text-foreground">
          {title}
        </h2>
        {hint === undefined ? null : (
          <p data-part={`${part}/meta`} className="type-meta text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

function HubBar({ filters }: { filters?: ReactNode }) {
  const t = useT()
  return (
    <div data-part="ph" className="flex items-center gap-2">
      <ReadHubSwitcher active="stories" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="w-56 p-0 large-type:w-64" />
      {filters === undefined ? null : <div className="ml-auto">{filters}</div>}
    </div>
  )
}

function LibrarySection({ model, covers }: { model: StoriesModel; covers: boolean }) {
  const t = useT()
  const shown = model.library.slice(0, covers ? LIBRARY_COVERS : LIBRARY_ROWS)
  const more =
    model.library.length === 0 ? undefined : (
      <AppLink data-part="sh/more" to="/stories" search={{ tab: 'library' }} className="inline-flex min-h-11 shrink-0 items-center gap-1 type-label text-link hover:underline">
        {t('story.library.all', { count: model.library.length })}
        <ChevronRightIcon aria-hidden="true" className="size-4" />
      </AppLink>
    )
  return (
    <section aria-labelledby="stories-library" className={SECTION}>
      <SectionHead id="stories-library" part="sh" title={t('story.tab.library')} hint={covers ? t('story.library.hint') : undefined} action={more} />
      {shown.length === 0 ? (
        <p className="type-body text-muted-foreground">{t('story.library.emptyBody')}</p>
      ) : (
        <StoryList stories={shown} covers={covers} label={t('story.tab.library')} part="books" shownInOneRow />
      )}
    </section>
  )
}

function LevelChips({ model, onFilterChange }: { model: StoriesModel; onFilterChange: StoriesViewProps['onFilterChange'] }) {
  const t = useT()
  const { filter } = model
  return (
    <div className="-mx-4 flex scrollbar-none overflow-x-auto px-4 md:mx-0 md:overflow-visible md:px-0">
      <ToggleGroup
        data-part="cl"
        aria-label={t('story.filter.level')}
        value={[filter.levelTagId ?? ALL_LEVELS]}
        onValueChange={(value: string[]) => value[0] !== undefined && onFilterChange({ ...filter, levelTagId: value[0] === ALL_LEVELS ? null : value[0] })}
        className="flex-nowrap md:flex-wrap"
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
    </div>
  )
}

function DiscoverSection({ model, covers, filters, onFilterChange, onClear }: { model: StoriesModel; covers: boolean; filters?: ReactNode; onFilterChange: StoriesViewProps['onFilterChange']; onClear: () => void }) {
  const t = useT()
  return (
    <section aria-labelledby="stories-discover" className={SECTION}>
      <SectionHead id="stories-discover" part="sh-2" title={t('story.discover.title')} action={filters} />
      {model.levels.length === 0 ? null : <LevelChips model={model} onFilterChange={onFilterChange} />}
      {model.discover.length === 0 ? (
        <Empty className="py-6 md:py-10">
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
      ) : (
        <StoryList stories={model.discover} covers={covers} label={t('story.discover.title')} part="books-2" />
      )}
    </section>
  )
}

function LibraryPage({ model, covers }: { model: StoriesModel; covers: boolean }) {
  const t = useT()
  return (
    <StagePageShell
      tone="story"
      launchState="ready"
      band={
        <section aria-labelledby="stories-library-page" className="flex flex-col gap-3 px-4 pt-4 pb-6 md:gap-4 md:px-10 md:pt-8 md:pb-10">
          <AppLink to="/stories" className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground">
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            {t('story.catalogue.title')}
          </AppLink>
          <h1 id="stories-library-page" className="type-title text-foreground">
            {t('story.tab.library')}
          </h1>
          <p className="max-w-2xl type-lead text-muted-foreground">{t('story.library.hint')}</p>
          <span className={STAGE_PILL}>{t('story.catalogue.libraryCount', { count: model.library.length })}</span>
        </section>
      }
      bodyClassName="gap-8 pt-6 md:pt-10"
    >
      {model.library.length === 0 ? (
        <Empty className="py-6 md:py-10">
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
      ) : (
        <StoryList stories={model.library} covers={covers} label={t('story.tab.library')} part="books" />
      )}
    </StagePageShell>
  )
}

function hubContent(props: StoriesViewProps, covers: boolean, t: ReturnType<typeof useT>): ReactNode {
  const { status, model } = props
  if (status === 'error') {
    return (
      <>
        {covers ? null : <HubBar />}
        <Alert variant="destructive">
          <AlertTitle>{t('story.error.title')}</AlertTitle>
          <AlertDescription>{t('story.error.body')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </>
    )
  }
  if (status === 'loading' || model === null) {
    return (
      <>
        <StoriesHubStageSkeleton />
        {covers ? null : <HubBar />}
        <StoryListSkeleton covers={covers} />
      </>
    )
  }
  if (model.catalogueCount === 0) {
    return (
      <>
        {covers ? null : <HubBar />}
        <Empty className="py-6 md:py-10">
          <EmptyHeader>
            <EmptyMedia>
              <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-STORIES-EMPTY']} seed="ST-C-STORIES-EMPTY" className="size-28" />
            </EmptyMedia>
            <EmptyTitle>{t('story.catalogue.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('story.catalogue.emptyBody')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    )
  }
  const sheet = (
    <StoryFilterSheet compact={!covers} filter={model.filter} activeCount={model.sheetFilterCount} tags={model.tags} languages={model.languages} onFilterChange={props.onFilterChange} onClear={props.onClear} />
  )
  return (
    <>
      <StoriesHubStage stage={model.stage} />
      {covers ? null : <HubBar filters={sheet} />}
      <LibrarySection model={model} covers={covers} />
      <DiscoverSection model={model} covers={covers} filters={covers ? sheet : undefined} onFilterChange={props.onFilterChange} onClear={props.onClear} />
    </>
  )
}

export function StoriesView(props: StoriesViewProps) {
  const t = useT()
  const covers = useFormFactor() === 'desktop'
  if (props.status === 'ready' && props.model !== null && props.model.catalogueCount > 0 && props.tab === 'library') return <LibraryPage model={props.model} covers={covers} />
  return (
    <div data-launch-state={props.status === 'ready' && props.model === null ? 'loading' : props.status} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        <h1 data-part="ph/h1" className={cn('type-display text-foreground', !covers && 'sr-only')}>
          {t('story.catalogue.title')}
        </h1>
        {hubContent(props, covers, t)}
      </div>
    </div>
  )
}

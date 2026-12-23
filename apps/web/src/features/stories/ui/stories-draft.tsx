import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, LogoMonogram, ReadHubSwitcher, ROW_LIST, StoryBook } from '@/shared/ui'

import type { StoriesModel, StoryShelfItem } from '../screens/stories-model'

import { StoryFilterSheet } from './story-filter-sheet'
import { StoryShelfLink } from './story-shelf'

export const DRAFT_VARIANT: 'a' | 'b' | 'c' | 'now' = 'now' as 'a' | 'b' | 'c' | 'now'

type Reading = StoryShelfItem & { reading: NonNullable<StoryShelfItem['reading']> }

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage bg-stage-story text-foreground md:min-h-80 md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 md:pt-8 md:pl-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pt-5 md:pr-0 md:pb-8 md:pl-10'

function Stage({ story }: { story: Reading }) {
  const t = useT()
  const { formatNumber } = useIntl()
  const { reading } = story
  return (
    <div className={LIFT}>
      <section aria-labelledby="stories-stage-title" data-part="band" className={BLOCK}>
        <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
        <div className={WORDS}>
          <p className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">{t('story.continue.label')}</p>
          <h2 id="stories-stage-title" lang={story.titleLang === '' ? undefined : story.titleLang} className="mt-3.5 line-clamp-2 break-keep type-title">
            {story.title}
          </h2>
          <p className="mt-1 type-meta text-muted-foreground md:type-lead">{t('story.continue.chapter', { number: reading.chapterNumber, total: reading.chapterCount })}</p>
          <p aria-hidden="true" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-3">
            <span className="type-score">{formatNumber(reading.percent)}%</span>
            <span className="type-lead whitespace-nowrap text-muted-foreground">đã đọc</span>
          </p>
        </div>
        <div aria-hidden="true" className="relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-12 md:pl-6">
          <div className="w-26 md:w-46">
            <StoryBook
              title={story.title}
              titleLang={story.titleLang}
              level={story.level}
              image={story.image}
              illustration={{ key: story.illustrationKey, seed: story.id }}
              className="aspect-5/7 h-auto w-full md:h-auto md:w-full"
            />
          </div>
        </div>
        <div className={FOOT}>
          <Progress value={reading.percent} tone="story" aria-label={t('story.continue.read', { percent: reading.percent })} className="md:max-w-90" />
          <div className="mt-4 flex flex-col gap-1 md:mt-6 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
            <AppLink
              to="/stories/$storyId/chapters/$chapterId"
              params={{ storyId: story.id, chapterId: reading.chapterId }}
              data-primary-action=""
              className={buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })}
            >
              {t('story.detail.continue', { number: reading.chapterNumber })}
            </AppLink>
            <AppLink to="/stories/$storyId" params={{ storyId: story.id }} className="hidden min-h-13 items-center gap-1 rounded-xl type-button whitespace-nowrap text-foreground md:inline-flex">
              {t('story.continue.storyPage')}
              <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
            </AppLink>
          </div>
        </div>
      </section>
    </div>
  )
}

function useLine() {
  const t = useT()
  return (story: StoryShelfItem): string => {
    if (story.reading !== null && story.reading.isFinished) return t('story.card.finished')
    if (story.reading !== null) return t('story.continue.chapter', { number: story.reading.chapterNumber, total: story.reading.chapterCount })
    if (story.level === '') return t('story.catalogue.chapters', { count: story.chapterCount })
    return t('story.card.chaptersLevel', { count: story.chapterCount, level: story.level })
  }
}

function Row({ story, mark }: { story: StoryShelfItem; mark?: string }) {
  const line = useLine()
  return (
    <li className="relative flex min-w-0 items-center gap-3 py-3">
      <StoryBook size="s" title={story.title} titleLang={story.titleLang} level={story.level} image={story.image} illustration={{ key: story.illustrationKey, seed: story.id }} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <AppLink to="/stories/$storyId" params={{ storyId: story.id }} lang={story.titleLang === '' ? undefined : story.titleLang} className="truncate type-item text-foreground after:absolute after:inset-0">
          {story.title}
        </AppLink>
        <p className="truncate type-meta text-muted-foreground">
          {line(story)}
          {mark === undefined ? null : ` · ${mark}`}
        </p>
        {story.reading === null ? null : <Progress value={story.reading.percent} size="sm" tone="story" aria-label={line(story)} className="max-w-60" />}
      </div>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </li>
  )
}

function Head({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="type-heading text-foreground">{title}</h2>
        {hint === undefined ? null : <p className="type-meta text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

function Levels({ model, extra }: { model: StoriesModel; extra?: string }) {
  const t = useT()
  return (
    <div className="-mx-4 flex scrollbar-none overflow-x-auto px-4 md:mx-0 md:px-0">
      <ToggleGroup aria-label={t('story.filter.level')} value={['all']} className="flex-nowrap">
        <ToggleGroupItem value="all">{t('story.filter.allLevels')}</ToggleGroupItem>
        {extra === undefined ? null : <ToggleGroupItem value="library">{extra}</ToggleGroupItem>}
        {model.levels.map((level) => (
          <ToggleGroupItem key={level.id} value={level.id}>
            {level.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

const COVERS_5 = 'grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-8 lg:grid-cols-5'
const COVERS_6 = 'grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-8 lg:grid-cols-6'

export interface StoriesDraftProps {
  model: StoriesModel
  hero: Reading
  onFilterChange: (filter: StoriesModel['filter']) => void
  onClear: () => void
}

export function StoriesDraft({ model, hero, onFilterChange, onClear }: StoriesDraftProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const variant = DRAFT_VARIANT
  const sheet = <StoryFilterSheet compact={!desktop} filter={model.filter} activeCount={model.sheetFilterCount} tags={model.tags} languages={model.languages} onFilterChange={onFilterChange} onClear={onClear} />
  const more = (
    <AppLink to="/stories" search={{ tab: 'library' }} className="inline-flex min-h-11 shrink-0 items-center gap-1 type-label text-link">
      {t('story.library.all', { count: model.library.length })}
      <ChevronRightIcon aria-hidden="true" className="size-4" />
    </AppLink>
  )
  const libraryIds = new Set(model.library.map((story) => story.id))
  const readingById = new Map(model.library.map((story) => [story.id, story]))
  const everything = [...model.library, ...model.discover.filter((story) => !libraryIds.has(story.id))]
  const rows = !desktop && variant !== 'a'
  const covers = variant === 'a' ? COVERS_5 : COVERS_6
  return (
    <div data-launch-state="ready" className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        <h1 className={cn('type-display text-foreground', !desktop && 'sr-only')}>{t('story.catalogue.title')}</h1>
        <Stage story={hero} />
        {desktop ? null : (
          <div className="flex items-center gap-2">
            <ReadHubSwitcher active="stories" booksLabel={t('nav.ebooks')} storiesLabel={t('nav.stories')} navLabel={t('nav.readHub.switcher')} className="w-56 p-0" />
            <div className="ml-auto">{sheet}</div>
          </div>
        )}
        {variant === 'c' ? (
          <section className="flex min-w-0 flex-col gap-4 md:gap-6">
            <Head title="Tất cả truyện" action={desktop ? sheet : undefined} />
            <Levels model={model} extra={`Thư viện của tôi (${model.library.length})`} />
            {rows ? (
              <ul className={ROW_LIST}>
                {everything.map((story) => (
                  <Row key={story.id} story={readingById.get(story.id) ?? story} mark={libraryIds.has(story.id) && readingById.get(story.id)?.reading === null ? 'Trong thư viện' : undefined} />
                ))}
              </ul>
            ) : (
              <ul className={covers}>
                {everything.map((story) => (
                  <StoryShelfLink key={story.id} story={readingById.get(story.id) ?? story} />
                ))}
              </ul>
            )}
          </section>
        ) : (
          <>
            <section className="flex min-w-0 flex-col gap-4 md:gap-6">
              <Head title={t('story.tab.library')} hint={rows ? undefined : t('story.library.hint')} action={more} />
              {rows ? (
                <ul className={ROW_LIST}>
                  {model.library.slice(0, 3).map((story) => (
                    <Row key={story.id} story={story} />
                  ))}
                </ul>
              ) : (
                <ul className={cn('-mx-4 flex scrollbar-none gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0', variant === 'a' ? 'md:grid-cols-4 lg:grid-cols-5' : 'md:grid-cols-4 lg:grid-cols-6')}>
                  {model.library.map((story, index) => (
                    <StoryShelfLink key={story.id} story={story} className={cn('w-30 shrink-0 md:w-auto', index >= (variant === 'a' ? 5 : 6) && 'md:hidden')} />
                  ))}
                </ul>
              )}
            </section>
            <section className="flex min-w-0 flex-col gap-4 md:gap-6">
              <Head title={t('story.discover.title')} action={desktop ? sheet : undefined} />
              <Levels model={model} />
              {rows ? (
                <ul className={ROW_LIST}>
                  {model.discover.map((story) => (
                    <Row key={story.id} story={story} />
                  ))}
                </ul>
              ) : (
                <ul className={covers}>
                  {model.discover.map((story) => (
                    <StoryShelfLink key={story.id} story={story} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}

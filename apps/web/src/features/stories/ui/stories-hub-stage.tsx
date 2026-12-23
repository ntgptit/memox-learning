import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, LogoMonogram, StoryBook } from '@/shared/ui'

import type { StoriesStage, StoryShelfItem } from '../screens/stories-model'

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage bg-stage-story text-foreground md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 large-type:pr-5 md:pt-8 md:pl-10 md:large-type:pr-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10 md:large-type:pr-10'
const ACTION = buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })
const TITLE_ID = 'stories-hub-stage-title'

interface StageWords {
  label: string
  meta: string
  figure: string
  unit: string
  figureSpoken: boolean
}

function Watermark() {
  return <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
}

function StageCover({ story }: { story: StoryShelfItem }) {
  const roomy = useFormFactor() === 'desktop'
  return (
    <div aria-hidden="true" data-part="band/scl" className="relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-10 md:pl-6 large-type:hidden">
      <div className="w-24 md:w-48">
        <StoryBook
          decorative
          title={story.title}
          titleLang={story.titleLang}
          level={story.level}
          hideLevelChip={!roomy}
          image={story.image}
          illustration={{ key: story.illustrationKey, seed: story.id }}
          className="aspect-5/7 h-auto w-full md:h-auto md:w-full"
        />
      </div>
    </div>
  )
}

function StageBlock({ story, words, progress, actions }: { story: StoryShelfItem; words: StageWords; progress: ReactNode; actions: ReactNode }) {
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <p data-part="band/lb" className="inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground">
            {words.label}
          </p>
          <h2 id={TITLE_ID} data-part="band/h2" data-free-name="" lang={story.titleLang === '' ? undefined : story.titleLang} className="mt-3.5 line-clamp-2 break-keep type-title">
            {story.title}
          </h2>
          {words.meta === '' ? null : (
            <p data-part="band/meta" className="mt-1 type-meta text-muted-foreground md:type-lead">
              {words.meta}
            </p>
          )}
          <p aria-hidden={words.figureSpoken ? undefined : true} data-part="band/score" className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-4">
            <span data-part="band/score/b" className="type-score">
              {words.figure}
            </span>{' '}
            <span data-part="band/score/u" className="type-lead whitespace-nowrap text-muted-foreground">
              {words.unit}
            </span>
          </p>
        </div>
        <StageCover story={story} />
        <div className={FOOT}>
          {progress}
          <div className={cn('flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-6', progress === null ? 'md:mt-1' : 'mt-4 md:mt-5')}>{actions}</div>
        </div>
      </section>
    </div>
  )
}

function StageDone() {
  const t = useT()
  return (
    <div className={LIFT}>
      <section aria-labelledby={TITLE_ID} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={cn(WORDS, 'col-span-2 pr-5 pb-5 md:pr-10 md:pb-8')}>
          <h2 id={TITLE_ID} data-part="band/h2" className="type-title">
            {t('story.stage.done')}
          </h2>
          <p data-part="band/meta" className="mt-2 type-meta text-muted-foreground md:type-lead">
            {t('story.catalogue.emptyBody')}
          </p>
        </div>
      </section>
    </div>
  )
}

export function StoriesHubStage({ stage }: { stage: StoriesStage | null }) {
  const t = useT()
  const { formatNumber } = useIntl()
  if (stage === null) return <StageDone />
  const { story } = stage
  if (stage.kind === 'start') {
    return (
      <StageBlock
        story={story}
        words={{
          label: stage.inLibrary ? t('story.tab.library') : t('story.stage.newest'),
          meta: story.level,
          figure: formatNumber(story.chapterCount),
          unit: t('story.stage.chaptersUnit', { count: story.chapterCount }),
          figureSpoken: true,
        }}
        progress={null}
        actions={
          <AppLink to="/stories/$storyId" params={{ storyId: story.id }} data-part="band/btn" data-primary-action="" className={ACTION}>
            {t('story.stage.open')}
          </AppLink>
        }
      />
    )
  }
  const { reading } = stage.story
  return (
    <StageBlock
      story={story}
      words={{
        label: t('story.continue.label'),
        meta: t('story.continue.chapter', { number: reading.chapterNumber, total: reading.chapterCount }),
        figure: formatNumber(reading.percent / 100, { style: 'percent' }),
        unit: t('story.stage.readUnit'),
        figureSpoken: false,
      }}
      progress={<Progress data-part="band/bar" value={reading.percent} tone="story" aria-label={t('story.continue.read', { percent: reading.percent })} className="md:max-w-90" />}
      actions={
        <>
          <AppLink to="/stories/$storyId/chapters/$chapterId" params={{ storyId: story.id, chapterId: reading.chapterId }} data-part="band/btn" data-primary-action="" className={ACTION}>
            {t('story.detail.continue', { number: reading.chapterNumber })}
          </AppLink>
          <AppLink to="/stories/$storyId" params={{ storyId: story.id }} data-part="band/more" className="hidden min-h-13 items-center gap-1 type-button whitespace-nowrap text-foreground md:inline-flex">
            {t('story.continue.storyPage')}
            <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
          </AppLink>
        </>
      }
    />
  )
}

export function StoriesHubStageSkeleton() {
  const t = useT()
  return (
    <div className={LIFT}>
      <div role="status" aria-busy="true" aria-label={t('common.loading')} data-part="band" className={BLOCK}>
        <Watermark />
        <div className={WORDS}>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="mt-3.5 h-7 w-44 md:h-9 md:w-72" />
          <Skeleton className="mt-2 h-5 w-32 md:w-40" />
          <Skeleton className="mt-4 h-14 w-32 md:mt-auto md:h-20 md:w-44" />
        </div>
        <div className={FOOT}>
          <Skeleton className="h-3 w-full md:max-w-90" />
          <Skeleton className="mt-4 h-12 w-full md:mt-5 md:h-13 md:w-44" />
        </div>
      </div>
    </div>
  )
}

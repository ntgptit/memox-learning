import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ObjectCompact, StoryBook } from '@/shared/ui'

import type { StoryShelfItem } from '../screens/stories-model'

import { STAGE_PILL } from './story-stage'

export function StoriesHero({ story, header }: { story: StoryShelfItem & { reading: NonNullable<StoryShelfItem['reading']> }; header?: ReactNode }) {
  const t = useT()
  const { reading } = story
  const book = <StoryBook title={story.title} titleLang={story.titleLang} level={story.level} image={story.image} illustration={{ key: story.illustrationKey, seed: story.id }} size="l" />
  return (
    <section aria-labelledby="stories-hero-title">
      {header}
      <div data-part="band/shero" className={cn('flex flex-col gap-4 px-4 pb-5 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12', header === undefined ? 'pt-5' : 'pt-3')}>
        <AppLink to="/stories/$storyId" params={{ storyId: story.id }} data-part="band/shero/bkw" tabIndex={-1} aria-hidden="true" className="hidden shrink-0 rounded-2xl md:block">
          {book}
        </AppLink>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start gap-4">
            <AppLink to="/stories/$storyId" params={{ storyId: story.id }} tabIndex={-1} aria-hidden="true" className="shrink-0 rounded-2xl md:hidden">
              <ObjectCompact fit="upright">{book}</ObjectCompact>
            </AppLink>
            <div className="flex min-w-0 flex-1 flex-col">
              <p data-part="band/shero/meta" className={STAGE_PILL}>
                {t('story.continue.label')}
              </p>
              <h1 data-part="band/shero/h1" id="stories-hero-title" data-free-name="" lang={story.titleLang === '' ? undefined : story.titleLang} className="mt-2 break-keep type-display text-foreground">
                {story.title}
              </h1>
              <p data-part="band/shero/lead" className="mt-2 text-muted-foreground type-lead">
                {t('story.continue.chapter', { number: reading.chapterNumber, total: reading.chapterCount })}
              </p>
            </div>
          </div>
          <Progress data-part="band/shero/bar" value={reading.percent} size="sm" tone="story" aria-label={t('story.continue.read', { percent: reading.percent })} className="mt-3 max-w-105 md:mt-4" />
          <p data-part="band/shero/meta-2" aria-hidden="true" className="mt-1.5 text-muted-foreground type-meta md:mt-2">
            {t('story.continue.read', { percent: reading.percent })}
          </p>
          <ActionGroup data-part="band/shero/cl" className="mt-4 w-full min-w-0 gap-3 md:mt-6 md:w-auto">
            <AppLink
              data-part="band/shero/cl/btn"
              to="/stories/$storyId/chapters/$chapterId"
              params={{ storyId: story.id, chapterId: reading.chapterId }}
              className={buttonVariants({ size: 'lg', className: 'grow md:grow-0' })}
            >
              {t('story.detail.continue', { number: reading.chapterNumber })}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </AppLink>
            <AppLink data-part="band/shero/cl/btn-2" to="/stories/$storyId" params={{ storyId: story.id }} className={buttonVariants({ variant: 'outline', size: 'lg', className: 'max-md:hidden' })}>
              {t('story.continue.storyPage')}
            </AppLink>
          </ActionGroup>
        </div>
      </div>
    </section>
  )
}

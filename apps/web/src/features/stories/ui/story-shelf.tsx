import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'
import { sharedObjectProps, storyCoverTransitionName } from '@/shared/lib/view-transition'
import { AppLink, StoryBook, StoryBookCaption } from '@/shared/ui'

import type { StoryShelfItem } from '../screens/stories-model'

import { useStoryLine } from './use-story-line'

export const STORY_COVER_GRID = 'grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-8 lg:grid-cols-5 xl:grid-cols-7 large-type:md:grid-cols-3 large-type:lg:grid-cols-4 large-type:xl:grid-cols-5'

export function StoryShelfLink({ story, part, className }: { story: StoryShelfItem; part?: string; className?: string }) {
  const line = useStoryLine('chapters')(story)
  return (
    <li data-part={part} className={cn('flex min-w-0 flex-col', className)}>
      <AppLink to="/stories/$storyId" params={{ storyId: story.id }} className="flex min-w-0 flex-col rounded-2xl">
        <div className="flex min-w-0 flex-col" {...sharedObjectProps(storyCoverTransitionName(story.id), [`/stories/${story.id}`])}>
          <StoryBook
            title={story.title}
            titleLang={story.titleLang}
            level={story.level}
            image={story.image}
            illustration={{ key: story.illustrationKey, seed: story.id }}
            className="aspect-5/7 h-auto w-full md:h-auto md:w-full"
          />
        </div>
        <StoryBookCaption title={story.title} titleLang={story.titleLang} progressLabel={line.label} progressPercent={line.percent} />
      </AppLink>
    </li>
  )
}

export function StoryShelfGrid({ label, part, children, className }: { label: string; part?: string; children: ReactNode; className?: string }) {
  return (
    <ul data-part={part} aria-label={label} className={cn(STORY_COVER_GRID, className)}>
      {children}
    </ul>
  )
}

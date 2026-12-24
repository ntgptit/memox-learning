import { cn } from '@/shared/lib/utils'
import { sharedObjectProps, storyCoverTransitionName } from '@/shared/lib/view-transition'
import { AppLink, StoryBook, StoryBookCaption } from '@/shared/ui'

import type { StoryShelfItem } from '../domain/story-shelf-model'

import { useStoryLine } from './use-story-line'

export function StoryShelfLink({ story, part, className }: { story: StoryShelfItem; part?: string; className?: string }) {
  const line = useStoryLine()(story)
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

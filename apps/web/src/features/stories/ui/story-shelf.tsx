import type { ReactNode } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { sharedObjectProps, storyCoverTransitionName } from '@/shared/lib/view-transition'
import { AppLink, StoryBook, StoryBookCaption } from '@/shared/ui'

import type { StoryShelfItem } from '../screens/stories-model'

function useCaption() {
  const t = useT()
  return (story: StoryShelfItem): { label: string; percent?: number } => {
    if (story.reading !== null && story.reading.isFinished) return { label: t('story.card.finished'), percent: story.reading.percent }
    if (story.reading !== null) return { label: t('story.continue.chapter', { number: story.reading.chapterNumber, total: story.reading.chapterCount }), percent: story.reading.percent }
    if (story.level === '') return { label: t('story.catalogue.chapters', { count: story.chapterCount }) }
    return { label: t('story.card.chaptersLevel', { count: story.chapterCount, level: glueLastWord(story.level) }) }
  }
}

export function StoryShelfLink({ story, part, className }: { story: StoryShelfItem; part?: string; className?: string }) {
  const caption = useCaption()(story)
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
        <StoryBookCaption title={story.title} titleLang={story.titleLang} progressLabel={caption.label} progressPercent={caption.percent} />
      </AppLink>
    </li>
  )
}

export function StoryShelfGrid({ label, part, children, className }: { label: string; part?: string; children: ReactNode; className?: string }) {
  return (
    <ul data-part={part} aria-label={label} className={cn('grid grid-cols-2 gap-x-4 gap-y-6 large-type:max-sm:grid-cols-1 sm:grid-cols-3 md:grid-cols-4 md:gap-x-6 lg:grid-cols-5 md:gap-y-8', className)}>
      {children}
    </ul>
  )
}

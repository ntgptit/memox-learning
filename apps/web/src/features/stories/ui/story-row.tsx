import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Progress } from '@/components/ui/progress'
import { cn } from '@/shared/lib/utils'
import { AppLink, ROW_LIST, StoryBook } from '@/shared/ui'

import type { StoryShelfItem } from '../screens/stories-model'

import { useStoryLine } from './use-story-line'

export function StoryRow({ story, part }: { story: StoryShelfItem; part?: string }) {
  const line = useStoryLine('chaptersAndLevel')(story)
  return (
    <li data-part={part} className="min-w-0">
      <AppLink to="/stories/$storyId" params={{ storyId: story.id }} className="flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3">
        <StoryBook decorative size="s" title={story.title} titleLang={story.titleLang} level={story.level} image={story.image} illustration={{ key: story.illustrationKey, seed: story.id }} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span lang={story.titleLang === '' ? undefined : story.titleLang} data-free-name="" className="truncate type-item text-foreground">
            {story.title}
          </span>
          <span className="truncate type-meta text-muted-foreground">{line.label}</span>
          {line.percent === undefined ? null : <Progress value={line.percent} size="sm" tone="story" aria-label={line.label} className="max-w-60" />}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

export function StoryRowList({ label, part, children, className }: { label: string; part?: string; children: ReactNode; className?: string }) {
  return (
    <ul data-part={part} aria-label={label} className={cn(ROW_LIST, className)}>
      {children}
    </ul>
  )
}

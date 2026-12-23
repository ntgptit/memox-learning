import { CheckIcon, ChevronRightIcon, RotateCcwIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog } from '@/shared/ui'

import type { StoryPageChapter } from '../screens/story-page-model'

function ChapterMark({ state, part }: { state: StoryPageChapter['state']; part: string }) {
  const t = useT()
  if (state === 'read') {
    return (
      <Badge data-part={part} variant="secondary">
        <CheckIcon data-icon="inline-start" aria-hidden="true" />
        {t('story.chapter.read')}
      </Badge>
    )
  }
  if (state === 'current') {
    return (
      <Badge data-part={part} variant="accent">
        {t('story.chapter.current')}
      </Badge>
    )
  }
  if (state === 'new') {
    return (
      <Badge data-part={part} variant="outline">
        {t('story.chapter.new')}
      </Badge>
    )
  }
  return null
}

const hasProgress = (chapter: StoryPageChapter) => chapter.state === 'read' || chapter.state === 'current'

export interface StoryChapterListProps {
  storyId: string
  titleLang: string
  chapters: readonly StoryPageChapter[]
  onReset: (chapterId: string) => void
}

export function StoryChapterList({ storyId, titleLang, chapters, onReset }: StoryChapterListProps) {
  const t = useT()
  const intl = useIntl()
  const [asked, setAsked] = useState<StoryPageChapter | null>(null)
  const [asking, setAsking] = useState(false)
  const listId = useId()
  return (
    <>
      <ul data-part="rows" aria-label={t('story.detail.chapters')} className="flex flex-col divide-y divide-border">
        {chapters.map((chapter, index) => {
          const part = `rows/row${index === 0 ? '' : `-${index + 1}`}`
          const isCurrent = chapter.state === 'current'
          return (
            <li key={chapter.id} data-part={part} className="py-1 first:pt-0 last:pb-0">
              <div
                className={cn(
                  'relative flex min-h-20 items-center gap-3 rounded-2xl px-3 py-3 motion-safe:transition-colors motion-safe:duration-150 md:gap-4 md:px-4',
                  isCurrent ? 'bg-pillar-story/20 hover:bg-pillar-story/30' : 'hover:bg-secondary/60',
                )}
              >
                <AppLink
                  to="/stories/$storyId/chapters/$chapterId"
                  params={{ storyId, chapterId: chapter.id }}
                  aria-labelledby={`${listId}-${chapter.id}-title`}
                  aria-describedby={chapter.state === 'unread' ? undefined : `${listId}-${chapter.id}-mark`}
                  className="absolute inset-0 rounded-2xl"
                />
                <span
                  data-part={`${part}/rlead/lic`}
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-pillar-story text-pillar-story-foreground type-item tabular-nums"
                >
                  {chapter.number}
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                    <span id={`${listId}-${chapter.id}-title`} data-part={`${part}/rb/tt`} className="type-item text-foreground">
                      {intl.formatMessage(
                        { id: 'story.chapter.titled' },
                        {
                          number: chapter.number,
                          title: (
                            <span key="title" lang={titleLang === '' ? undefined : titleLang} className="break-keep">
                              {chapter.title}
                            </span>
                          ),
                        },
                      )}
                    </span>
                    {chapter.wordCount > 0 ? (
                      <span className="text-muted-foreground type-meta tabular-nums">
                        {t('story.chapter.readMinutes', { minutes: chapter.readingMinutes })}
                        {' · '}
                        {t('story.chapter.wordCount', { count: chapter.wordCount })}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center empty:hidden">
                    <span id={`${listId}-${chapter.id}-mark`} className="flex empty:hidden">
                      <ChapterMark part={`${part}/end/chip`} state={chapter.state} />
                    </span>
                    {hasProgress(chapter) ? (
                      <Button
                        variant="quiet"
                        size="icon"
                        className="relative -my-2"
                        aria-label={t('story.chapter.reset.action', { number: chapter.number })}
                        onClick={() => {
                          setAsked(chapter)
                          setAsking(true)
                        }}
                      >
                        <RotateCcwIcon aria-hidden="true" className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t('story.chapter.reset.title', { number: asked?.number ?? 0 })}
        description={t('story.chapter.reset.body')}
        confirmLabel={t('story.chapter.reset.confirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => {
          setAsking(false)
          if (asked !== null) onReset(asked.id)
        }}
      />
    </>
  )
}

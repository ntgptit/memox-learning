import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, StoryBook, StoryBookCaption } from '@/shared/ui'

import { mergeReadingItems } from '../domain/home-reading-items'
import { HomeSectionHead, MoreLink } from './home-learning-blocks'
import type { HomeReadingEbook, HomeReadingEntry, HomeReadingStory } from './home-view-types'

export function HomeReading({
  part,
  head,
  stories,
  ebooks = [],
  items,
  headingId = 'home-reading',
  titleKey = 'home.reading.title',
}: {
  part: string
  head: string
  stories: HomeReadingStory[]
  ebooks?: HomeReadingEbook[]
  items?: readonly HomeReadingEntry[]
  headingId?: string
  titleKey?: 'home.reading.title' | 'home.reading.storiesTitle' | 'home.reading.ebooksTitle'
}) {
  const t = useT()
  const listRef = useRef<HTMLUListElement>(null)
  const [scrollState, setScrollState] = useState({ canPrev: false, canNext: false })
  const entries = items ?? mergeReadingItems(stories, ebooks)

  const syncScroll = useCallback(() => {
    const node = listRef.current
    if (node === null) return
    const canPrev = node.scrollLeft > 4
    const canNext = node.scrollLeft + node.clientWidth < node.scrollWidth - 4
    setScrollState((prev) => (prev.canPrev === canPrev && prev.canNext === canNext ? prev : { canPrev, canNext }))
  }, [])

  useEffect(() => {
    const node = listRef.current
    if (node === null) return
    syncScroll()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(syncScroll)
    observer.observe(node)
    return () => observer.disconnect()
  }, [entries.length, syncScroll])

  if (entries.length === 0) return null
  const hasStories = entries.some((entry) => entry.kind === 'story')
  const hasEbooks = entries.some((entry) => entry.kind === 'ebook')
  const slideBy = (direction: -1 | 1) => {
    const node = listRef.current
    if (node === null) return
    const step = Math.max(184, Math.floor(node.clientWidth * 0.75))
    node.scrollBy({ left: direction * step, behavior: 'smooth' })
  }
  const more =
    hasStories && hasEbooks ? (
      <div className="flex shrink-0 items-center gap-4">
        <MoreLink part={`${part}/${head}/more`} target={{ to: '/stories' }}>
          {t('home.reading.more')}
        </MoreLink>
        <MoreLink part={`${part}/${head}/more-2`} target={{ to: '/ebooks' }}>
          {t('home.reading.ebooksMore')}
        </MoreLink>
      </div>
    ) : hasStories ? (
      <MoreLink part={`${part}/${head}/more`} target={{ to: '/stories' }}>
        {t('home.reading.more')}
      </MoreLink>
    ) : (
      <MoreLink part={`${part}/${head}/more`} target={{ to: '/ebooks' }}>
        {t('home.reading.ebooksMore')}
      </MoreLink>
    )

  const compactGrid = entries.length <= 2
  const itemClass = compactGrid ? 'min-w-0 md:w-40 md:shrink-0' : 'w-40 shrink-0'
  const coverClass = compactGrid ? 'aspect-5/7 h-auto w-full md:h-56 md:w-40' : undefined

  return (
    <section aria-labelledby={headingId} className="flex h-full min-w-0 flex-col gap-4">
      <HomeSectionHead id={headingId} part={`${part}/${head}`} title={t(titleKey)} more={more} />
      <div className="relative">
        <ul
          ref={listRef}
          onScroll={syncScroll}
          data-part={`${part}/cl`}
          className={cn(
            compactGrid
              ? 'grid grid-cols-2 gap-4 pt-1 pb-2 md:-mx-1 md:flex md:gap-6 md:px-1'
              : '-mx-4 -mt-2 flex scrollbar-none gap-6 overflow-x-auto px-4 pt-2 pb-2 md:-mx-1 md:px-1',
          )}
        >
        {entries.map((entry) => {
          if (entry.kind === 'ebook') {
            const { ebook } = entry
            const percent = clampPercent(ebook.completionPct)
            const isFinished = ebook.isFinished ?? percent >= 100
            const targetChapterId = isFinished ? (ebook.firstChapterId ?? ebook.chapterId) : ebook.chapterId
            const progressLabel = ebook.notStarted
              ? t('home.reading.ebookUnits', { count: ebook.chapterCount })
              : isFinished
                ? t('home.reading.finished')
                : t('home.reading.ebookChapter', { number: ebook.chapterNumber, total: ebook.chapterCount })

            return (
              <li key={`ebook-${ebook.ebookId}`} className={itemClass}>
                <AppLink
                  {...(ebook.notStarted
                    ? { to: '/ebooks/$ebookId' as const, params: { ebookId: ebook.ebookId } }
                    : { to: '/ebooks/$ebookId/chapters/$chapterId' as const, params: { ebookId: ebook.ebookId, chapterId: targetChapterId } })}
                  className="flex flex-col rounded-3xl type-meta"
                >
                  <StoryBook
                    kind="book"
                    title={ebook.title}
                    titleLang=""
                    level={ebook.level ?? ''}
                    image={ebook.image}
                    illustration={{ seed: ebook.ebookId }}
                    decorative
                    className={coverClass}
                  />
                  <StoryBookCaption title={ebook.title} progressLabel={progressLabel} progressPercent={ebook.notStarted ? undefined : percent} />
                </AppLink>
              </li>
            )
          }

          const { story } = entry
          const progressLabel = story.notStarted
            ? t('home.reading.storyChapters', { count: story.chapterCount })
            : story.isFinished
              ? t('home.reading.finished')
              : t('home.reading.chapter', { number: story.chapterNumber, total: story.chapterCount })
          return (
            <li key={`story-${story.storyId}`} className={itemClass}>
              <AppLink
                {...(story.notStarted
                  ? { to: '/stories/$storyId' as const, params: { storyId: story.storyId } }
                  : { to: '/stories/$storyId/chapters/$chapterId' as const, params: { storyId: story.storyId, chapterId: story.chapterId } })}
                className="flex flex-col rounded-3xl type-meta"
              >
                <StoryBook
                  title={story.title}
                  titleLang={story.titleLang}
                  level={story.level ?? ''}
                  image={story.image}
                  illustration={{ key: story.illustrationKey, seed: story.storyId }}
                  decorative
                  className={coverClass}
                />
                <StoryBookCaption
                  title={story.title}
                  titleLang={story.titleLang}
                  progressLabel={progressLabel}
                  progressPercent={story.notStarted ? undefined : story.percent}
                />
              </AppLink>
            </li>
          )
        })}
        {entries.length < 3 && (hasStories !== hasEbooks) ? (
          <li className={compactGrid ? 'min-w-0 md:w-40 md:shrink-0' : 'w-30 shrink-0 md:w-40'}>
            <AppLink
              to={hasEbooks ? '/ebooks' : '/stories'}
              className="group flex flex-col rounded-3xl type-meta"
            >
              <div
                aria-hidden="true"
                className={cn(
                  'flex items-center justify-center rounded-l-sm rounded-r-2xl border-2 border-dashed border-rail bg-surface-raised/65 transition duration-200 ease-out group-hover:border-ring/40 group-hover:bg-surface-raised group-hover:shadow-card-hover motion-safe:group-hover:-translate-y-1 motion-reduce:transition-none',
                  compactGrid ? 'aspect-5/7 w-full md:h-56 md:w-40' : 'h-42 w-30 md:h-56 md:w-40',
                )}
              >
                <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-link transition-transform duration-200 motion-safe:group-hover:scale-105">
                  <PlusIcon aria-hidden="true" className="size-5" />
                </span>
              </div>
              <div className="flex min-w-0 flex-col">
                <p className="mt-2 line-clamp-2 min-h-2-lines text-link type-item group-hover:underline md:mt-3">
                  {t(hasEbooks ? 'home.reading.exploreEbooks' : 'home.reading.exploreStories')}
                </p>
                <div className="mt-1 flex flex-wrap gap-2 type-meta">
                  <p className="w-full truncate text-muted-foreground type-meta">
                    {t(hasEbooks ? 'home.reading.exploreEbooksCaption' : 'home.reading.exploreStoriesCaption')}
                  </p>
                  <span aria-hidden="true" className="invisible h-1.5 w-full" />
                </div>
              </div>
            </AppLink>
          </li>
        ) : null}
        </ul>
        {scrollState.canPrev ? (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('home.next.slides.previous')}
            onClick={() => slideBy(-1)}
            className="absolute top-21 left-2 hidden -translate-y-1/2 md:top-28 md:inline-flex"
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
        ) : null}
        {scrollState.canNext ? (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('home.next.slides.next')}
            onClick={() => slideBy(1)}
            className="absolute top-21 right-2 hidden -translate-y-1/2 md:top-28 md:inline-flex"
          >
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </section>
  )
}

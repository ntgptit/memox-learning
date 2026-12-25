import { useT } from '@/shared/hooks/use-t'

import type { StoryShelfItem } from '../domain/story-shelf-model'

export interface StoryLine {
  label: string
  percent?: number
}

export function useStoryLine() {
  const t = useT()
  return (story: StoryShelfItem): StoryLine => {
    if (story.reading !== null && story.reading.isFinished) return { label: t('story.card.finished'), percent: story.reading.percent }
    if (story.reading !== null) return { label: t('story.continue.chapter', { number: story.reading.chapterNumber, total: story.reading.chapterCount }), percent: story.reading.percent }
    return { label: t('story.catalogue.chapters', { count: story.chapterCount }) }
  }
}

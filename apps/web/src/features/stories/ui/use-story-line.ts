import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'

import type { StoryShelfItem } from '../screens/stories-model'

export interface StoryLine {
  label: string
  percent?: number
}

export function useStoryLine(detail: 'chapters' | 'chaptersAndLevel') {
  const t = useT()
  return (story: StoryShelfItem): StoryLine => {
    if (story.reading !== null && story.reading.isFinished) return { label: t('story.card.finished'), percent: story.reading.percent }
    if (story.reading !== null) return { label: t('story.continue.chapter', { number: story.reading.chapterNumber, total: story.reading.chapterCount }), percent: story.reading.percent }
    if (story.level === '' || detail === 'chapters') return { label: t('story.catalogue.chapters', { count: story.chapterCount }) }
    return { label: t('story.card.chaptersLevel', { count: story.chapterCount, level: glueLastWord(story.level) }) }
  }
}

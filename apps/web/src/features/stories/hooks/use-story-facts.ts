import { useT } from '@/shared/hooks/use-t'

import type { StoryFacets } from '../data/story-repository'
import type { StorySummary } from '../domain/story-catalogue'

export function useStoryFacts(facets: StoryFacets): (story: StorySummary) => string {
  const t = useT()
  return (story) =>
    [
      facets.languages.find((language) => language.id === story.textLanguageId)?.name,
      facets.levels.find((level) => level.id === story.levelTagId)?.name,
      t('story.catalogue.chapters', { count: story.chapterCount }),
    ]
      .filter((part): part is string => part !== undefined && part !== '')
      .join(' · ')
}

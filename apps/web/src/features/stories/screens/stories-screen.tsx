import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { usePublishedMediaUrls } from '@/features/media'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { CONTINUE_READING_TABLES } from '../data/continue-reading'
import { NO_FILTER, type CatalogueFilter } from '../domain/story-catalogue'
import { searchOf } from '../domain/story-catalogue-search'
import { useStoryCatalogue } from '../hooks/use-story-catalogue'
import { useStoryFacets } from '../hooks/use-story-facets'
import { readEveryPlace } from '../hooks/use-warm-stories'
import { StoriesView } from '../ui/stories-view'

import { buildStoriesModel } from './stories-model'

function StoriesContent({ onRetry }: { onRetry: () => void }) {
  const search = useSearch({ from: '/_app/stories/' })
  const navigate = useNavigate()
  const database = useLocalDatabase()
  const catalogue = useStoryCatalogue()
  const facets = useStoryFacets()
  const places = useLiveRead(database, readEveryPlace, CONTINUE_READING_TABLES, 50, null, 'stories:places')
  const coverIds = catalogue.status === 'ready' ? catalogue.data.stories.map((story) => story.coverAssetId) : []
  const coverUrls = usePublishedMediaUrls(coverIds)
  const tab = search.tab === 'library' ? 'library' : 'all'

  const model = useMemo(() => {
    if (catalogue.status !== 'ready' || facets.status !== 'ready' || places.status !== 'ready') return null
    return buildStoriesModel({ stories: catalogue.data.stories, continueReading: places.data, openedIds: catalogue.data.readingIds, facets: facets.data, search, coverUrls })
  }, [catalogue, facets, places, search, coverUrls])

  const changeFilter = (filter: CatalogueFilter) => void navigate({ to: '/stories', search: searchOf(tab, filter), replace: true, resetScroll: false })
  const failed = catalogue.status === 'error' || facets.status === 'error' || places.status === 'error'
  return (
    <StoriesView
      status={failed ? 'error' : model === null ? 'loading' : 'ready'}
      model={model}
      tab={tab}
      onFilterChange={changeFilter}
      onClear={() => changeFilter(NO_FILTER)}
      onRetry={onRetry}
    />
  )
}

export function StoriesScreen() {
  const [attempt, setAttempt] = useState(0)
  return <StoriesContent key={attempt} onRetry={() => setAttempt((count) => count + 1)} />
}

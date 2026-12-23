import type { StoryFacets, StoryTag } from '../data/story-repository'
import type { ContinueReadingStory } from '../domain/continue-reading'
import { filterCatalogue, type CatalogueFilter, type StorySummary } from '../domain/story-catalogue'
import { filterOfSearch, type CatalogueSearch } from '../domain/story-catalogue-search'

export interface StoryReadingPlace {
  chapterId: string
  chapterNumber: number
  chapterCount: number
  percent: number
  isFinished: boolean
}

export interface StoryShelfItem {
  id: string
  title: string
  titleLang: string
  level: string
  image: string | undefined
  illustrationKey: number | null
  chapterCount: number
  reading: StoryReadingPlace | null
}

export type StoriesStage = { kind: 'continue'; story: StoryShelfItem & { reading: StoryReadingPlace } } | { kind: 'start'; story: StoryShelfItem; inLibrary: boolean }

export interface StoriesModel {
  stage: StoriesStage | null
  library: StoryShelfItem[]
  discover: StoryShelfItem[]
  catalogueCount: number
  filter: CatalogueFilter
  sheetFilterCount: number
  levels: StoryTag[]
  tags: StoryTag[]
  languages: StoryFacets['languages']
}

export interface StoriesSource {
  stories: readonly StorySummary[]
  continueReading: readonly ContinueReadingStory[]
  openedIds?: readonly string[]
  facets: StoryFacets
  search: CatalogueSearch
  coverUrls: Readonly<Record<string, string>>
}

function placeOf(row: ContinueReadingStory): StoryReadingPlace {
  return { chapterId: row.chapterId, chapterNumber: row.chapterNumber, chapterCount: row.chapterCount, percent: row.percent, isFinished: row.isFinished }
}

function stageOf(reading: StoryShelfItem | null, library: readonly StoryShelfItem[], catalogue: readonly StoryShelfItem[], opened: ReadonlySet<string>): StoriesStage | null {
  if (reading !== null && reading.reading !== null) return { kind: 'continue', story: { ...reading, reading: reading.reading } }
  const unopened = (story: StoryShelfItem) => story.reading === null && story.chapterCount > 0
  const mine = library.find(unopened)
  if (mine !== undefined) return { kind: 'start', story: mine, inLibrary: true }
  const newest = catalogue.find((story) => unopened(story) && !opened.has(story.id))
  return newest === undefined ? null : { kind: 'start', story: newest, inLibrary: false }
}

export function buildStoriesModel({ stories, continueReading, openedIds = [], facets, search, coverUrls }: StoriesSource): StoriesModel {
  const places = new Map(continueReading.map((row) => [row.storyId, placeOf(row)]))
  const levelName = new Map(facets.levels.map((level) => [level.id, level.name]))
  const languageCode = new Map(facets.allLanguages.map((language) => [language.id, language.code]))
  const item = (story: StorySummary): StoryShelfItem => ({
    id: story.id,
    title: story.title,
    titleLang: languageCode.get(story.textLanguageId) ?? '',
    level: story.levelTagId === null ? '' : (levelName.get(story.levelTagId) ?? ''),
    image: story.coverAssetId === null ? undefined : coverUrls[story.coverAssetId],
    illustrationKey: story.illustrationKey,
    chapterCount: story.chapterCount,
    reading: places.get(story.id) ?? null,
  })

  const byId = new Map(stories.map((story) => [story.id, story]))
  const heroRow = continueReading.find((row) => !row.isFinished && byId.has(row.storyId))
  const readingOrder = new Map(continueReading.map((row, index) => [row.storyId, index]))
  const library = stories
    .filter((story) => story.inLibrary)
    .map((story, index) => ({ story, rank: readingOrder.get(story.id) ?? continueReading.length + index }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ story }) => item(story))

  const filter = filterOfSearch(search)
  const usedLevels = new Set(stories.map((story) => story.levelTagId))
  const usedTags = new Set(stories.flatMap((story) => story.tagIds))
  return {
    stage: stageOf(heroRow === undefined ? null : item(byId.get(heroRow.storyId)!), library, stories.map(item), new Set(openedIds)),
    library,
    discover: filterCatalogue(stories, filter).map((story) => ({ ...item(story), reading: null })),
    catalogueCount: stories.length,
    filter,
    sheetFilterCount: [filter.tagId !== null, filter.languageId !== null, filter.learnableOnly, filter.query !== ''].filter(Boolean).length,
    levels: facets.levels.filter((level) => usedLevels.has(level.id)),
    tags: facets.tags.filter((tag) => usedTags.has(tag.id)),
    languages: facets.languages,
  }
}

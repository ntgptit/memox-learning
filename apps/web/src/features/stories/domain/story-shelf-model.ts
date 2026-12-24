import type { ContinueReadingStory } from './continue-reading'
import { filterCatalogue, type CatalogueFilter, type StorySummary } from './story-catalogue'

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

export interface StoryShelfTag {
  id: string
  name: string
}

export interface StoryShelfLanguage {
  id: number
  code: string
  name: string
}

export interface StoryShelfFacets<Tag extends StoryShelfTag, Language extends StoryShelfLanguage> {
  levels: readonly Tag[]
  tags: readonly Tag[]
  languages: Language[]
  allLanguages: readonly StoryShelfLanguage[]
}

export interface StoryShelf<Tag extends StoryShelfTag = StoryShelfTag, Language extends StoryShelfLanguage = StoryShelfLanguage> {
  total: number
  discover: StoryShelfItem[]
  library: StoryShelfItem[]
  levels: string[]
  tags: Tag[]
  languages: Language[]
}

export interface StoryShelfSource<Tag extends StoryShelfTag, Language extends StoryShelfLanguage> {
  stories: readonly StorySummary[]
  continueReading: readonly ContinueReadingStory[]
  facets: StoryShelfFacets<Tag, Language>
  filter: CatalogueFilter
  coverUrls: Readonly<Record<string, string>>
}

function placeOf(row: ContinueReadingStory): StoryReadingPlace {
  return { chapterId: row.chapterId, chapterNumber: row.chapterNumber, chapterCount: row.chapterCount, percent: row.percent, isFinished: row.isFinished }
}

export function buildStoryShelf<Tag extends StoryShelfTag, Language extends StoryShelfLanguage>({
  stories,
  continueReading,
  facets,
  filter,
  coverUrls,
}: StoryShelfSource<Tag, Language>): StoryShelf<Tag, Language> {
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

  const shown = filterCatalogue(stories, filter)
  const readingOrder = new Map(continueReading.map((row, index) => [row.storyId, index]))
  const library = shown
    .filter((story) => story.inLibrary)
    .map((story, index) => ({ story, rank: readingOrder.get(story.id) ?? continueReading.length + index }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ story }) => item(story))

  const usedLevels = new Set(stories.map((story) => story.levelTagId))
  const usedTags = new Set(stories.flatMap((story) => story.tagIds))
  return {
    total: stories.length,
    discover: shown.map((story) => ({ ...item(story), reading: null })),
    library,
    levels: facets.levels.filter((level) => usedLevels.has(level.id)).map((level) => level.name),
    tags: facets.tags.filter((tag) => usedTags.has(tag.id)),
    languages: facets.languages,
  }
}

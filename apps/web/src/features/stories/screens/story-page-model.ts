import type { StoryDetail, StoryFacets } from '../data/story-repository'
import { resumeTarget, type ResumeTarget } from '../domain/reading-position'
import { chapterState, type ChapterState } from '../domain/story-reading'
import { readingLanguageOf } from '../domain/story-languages'
import { wordPairOf, type WordPair } from '../domain/story-words'


export interface StoryPageChapter {
  id: string
  number: number
  title: string
  state: ChapterState
  wordCount: number
  readingMinutes: number
}

export interface StoryPageModel {
  id: string
  title: string
  titleLang: string
  description: string
  level: string
  genres: string[]
  parallel: boolean
  glossary: boolean
  image: string | undefined
  illustrationKey: number | null
  chapterCount: number
  readCount: number
  progressPercent: number
  isCompleted: boolean
  inLibrary: boolean
  likeCount: number
  wordPair: WordPair | null
  resume: ResumeTarget
  chapters: StoryPageChapter[]
}

export interface StoryPageSource {
  detail: StoryDetail
  facets: StoryFacets
  coverUrls: Readonly<Record<string, string>>
  now: Date
  uiLocale: string
}

export function buildStoryPageModel({ detail, facets, coverUrls, now, uiLocale }: StoryPageSource): StoryPageModel {
  const { story, chapters, position, chapterPlaces } = detail
  const wordPair = wordPairOf(story, readingLanguageOf(detail.translationLanguages, uiLocale))
  const ordered = [...chapters].sort((a, b) => a.position - b.position)
  const mappedChapters: StoryPageChapter[] = ordered.map((chapter, index) => ({
    id: chapter.id,
    number: index + 1,
    title: chapter.title,
    state: chapterState(chapter, position, now, chapterPlaces),
    wordCount: chapter.wordCount,
    readingMinutes: chapter.wordCount > 0 ? Math.max(1, Math.round(chapter.wordCount / 180)) : 0,
  }))
  const readCount = mappedChapters.filter((chapter) => chapter.state === 'read').length
  const progressPercent = ordered.length > 0 ? Math.round((readCount / ordered.length) * 100) : 0
  return {
    id: story.id,
    title: story.title,
    titleLang: facets.allLanguages.find((language) => language.id === story.textLanguageId)?.code ?? '',
    description: story.description,
    level: facets.levels.find((level) => level.id === story.levelTagId)?.name ?? '',
    genres: facets.tags.filter((tag) => story.tagIds.includes(tag.id)).map((tag) => tag.name),
    parallel: wordPair !== null,
    glossary: wordPair !== null,
    image: story.coverAssetId === null ? undefined : coverUrls[story.coverAssetId],
    illustrationKey: story.illustrationKey,
    chapterCount: ordered.length,
    readCount,
    progressPercent,
    isCompleted: story.isCompleted,
    inLibrary: story.inLibrary,
    likeCount: story.likeCount,
    wordPair,
    resume: resumeTarget(position, ordered, story.isCompleted),
    chapters: mappedChapters,
  }
}

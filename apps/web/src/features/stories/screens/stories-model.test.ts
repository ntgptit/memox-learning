import { describe, expect, it } from 'vitest'

import type { StoryFacets } from '../data/story-repository'
import type { ContinueReadingStory } from '../domain/continue-reading'
import type { StorySummary } from '../domain/story-catalogue'

import { buildStoriesModel } from './stories-model'

const facets: StoryFacets = {
  languages: [{ id: 1, code: 'ko', name: 'Tiếng Hàn' }],
  allLanguages: [
    { id: 1, code: 'ko', name: 'Tiếng Hàn' },
    { id: 2, code: 'vi', name: 'Tiếng Việt' },
  ],
  levels: [
    { id: 'l1', kind: 'level', name: 'Sơ cấp 1' },
    { id: 'l2', kind: 'level', name: 'Sơ cấp 2' },
  ],
  tags: [{ id: 'g1', kind: 'genre', name: 'Đời thường' }],
}

function story(id: string, overrides: Partial<StorySummary> = {}): StorySummary {
  return {
    id,
    title: `title-${id}`,
    description: '',
    coverAssetId: null,
    illustrationKey: null,
    textLanguageId: 1,
    levelTagId: 'l1',
    tagIds: [],
    isLearnable: true,
    isCompleted: false,
    firstPublishedAt: null,
    chapterCount: 10,
    inLibrary: false,
    likeCount: 0,
    ...overrides,
  }
}

function reading(storyId: string, overrides: Partial<ContinueReadingStory> = {}): ContinueReadingStory {
  return { storyId, title: `title-${storyId}`, illustrationKey: null, titleLang: 'ko', level: 'Sơ cấp 1', chapterId: `${storyId}-c3`, chapterNumber: 3, chapterCount: 10, percent: 25, isFinished: false, ...overrides }
}

describe('buildStoriesModel', () => {
  it('keeps the most recent unfinished story on the stage and reads its place from the reading row (S31 Đọc tiếp)', () => {
    const stories = [story('a', { inLibrary: true }), story('b', { inLibrary: true })]
    const model = buildStoriesModel({ stories, continueReading: [reading('a', { isFinished: true, percent: 100 }), reading('b')], facets, search: {}, coverUrls: {} })
    expect(model.stage?.kind).toBe('continue')
    expect(model.stage?.story.id).toBe('b')
    expect(model.stage?.story.reading).toMatchObject({ chapterId: 'b-c3', chapterNumber: 3, percent: 25 })
  })

  it('invites the first library story that was never opened when nothing is being read (ST-C-STORIES-START)', () => {
    const stories = [story('a'), story('b', { inLibrary: true }), story('c', { inLibrary: true })]
    const model = buildStoriesModel({ stories, continueReading: [reading('b', { isFinished: true, percent: 100 })], facets, search: {}, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', inLibrary: true, story: { id: 'c', reading: null } })
  })

  it('invites the newest story that was never opened when the library has none (ST-C-STORIES-START)', () => {
    const stories = [story('a'), story('b'), story('c', { inLibrary: true })]
    const model = buildStoriesModel({ stories, continueReading: [reading('a', { isFinished: true, percent: 100 }), reading('c', { isFinished: true, percent: 100 })], facets, search: {}, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', inLibrary: false, story: { id: 'b' } })
  })

  it('does not call a story new when it was opened outside the library', () => {
    const stories = [story('a'), story('b'), story('c', { inLibrary: true })]
    const model = buildStoriesModel({ stories, continueReading: [reading('c', { isFinished: true, percent: 100 })], openedIds: ['a'], facets, search: {}, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', inLibrary: false, story: { id: 'b' } })
  })

  it('never invites a story without chapters', () => {
    const stories = [story('a', { inLibrary: true, chapterCount: 0 }), story('b', { chapterCount: 0 }), story('c')]
    const model = buildStoriesModel({ stories, continueReading: [], facets, search: {}, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', inLibrary: false, story: { id: 'c' } })
  })

  it('keeps the stage whatever the discover filters say', () => {
    const stories = [story('a', { levelTagId: 'l1' }), story('b', { levelTagId: 'l2' })]
    const model = buildStoriesModel({ stories, continueReading: [], facets, search: { level: 'l2' }, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', story: { id: 'a' } })
  })

  it('has no story on the stage when every story was read to the end (ST-C-STORIES-ALL-READ)', () => {
    const model = buildStoriesModel({ stories: [story('a')], continueReading: [reading('a', { isFinished: true, percent: 100 })], facets, search: {}, coverUrls: {} })
    expect(model.stage).toBeNull()
  })

  it('lists the library with the stories being read first, each with its reading place', () => {
    const stories = [story('a', { inLibrary: true }), story('b', { inLibrary: true }), story('c')]
    const model = buildStoriesModel({ stories, continueReading: [reading('b')], facets, search: {}, coverUrls: {} })
    expect(model.library.map((item) => item.id)).toEqual(['b', 'a'])
    expect(model.library[0]?.reading?.chapterNumber).toBe(3)
    expect(model.library[1]?.reading).toBeNull()
  })

  it('shows no reading place in the discover list (S31 Khám phá)', () => {
    const model = buildStoriesModel({ stories: [story('b', { inLibrary: true })], continueReading: [reading('b')], facets, search: {}, coverUrls: {} })
    expect(model.discover[0]?.reading).toBeNull()
  })

  it('filters the discover list by the level in the address and counts the filters on (ACT-C-STORIES-FILTER)', () => {
    const stories = [story('a', { levelTagId: 'l1' }), story('b', { levelTagId: 'l2' })]
    const model = buildStoriesModel({ stories, continueReading: [], facets, search: { level: 'l2' }, coverUrls: {} })
    expect(model.discover.map((item) => item.id)).toEqual(['b'])
    expect(model.catalogueCount).toBe(2)
    expect(model.filter.levelTagId).toBe('l2')
    expect(model.sheetFilterCount).toBe(0)
  })

  it('counts the filters that live in the sheet (genre, language, learnable, search)', () => {
    const model = buildStoriesModel({ stories: [story('a')], continueReading: [], facets, search: { tag: 'g1', learnable: true, q: 'x' }, coverUrls: {} })
    expect(model.sheetFilterCount).toBe(3)
  })

  it('names the level and the language of a story and uses an uploaded cover when its address is known', () => {
    const model = buildStoriesModel({ stories: [story('a', { coverAssetId: 'asset-1', levelTagId: 'l2' })], continueReading: [], facets, search: {}, coverUrls: { 'asset-1': 'https://cdn/x.png' } })
    expect(model.discover[0]).toMatchObject({ level: 'Sơ cấp 2', titleLang: 'ko', image: 'https://cdn/x.png' })
  })

  it('offers only the levels and genres the stories use', () => {
    const model = buildStoriesModel({ stories: [story('a', { levelTagId: 'l2' })], continueReading: [], facets, search: {}, coverUrls: {} })
    expect(model.levels.map((level) => level.id)).toEqual(['l2'])
    expect(model.tags).toEqual([])
  })
})

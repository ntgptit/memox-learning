import { describe, expect, it } from 'vitest'

import type { ContinueReadingStory } from './continue-reading'
import { NO_FILTER, type StorySummary } from './story-catalogue'
import { buildStoryShelf } from './story-shelf-model'


const facets = {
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

describe('buildStoryShelf', () => {
  it('lists the library with the stories being read first, each with its reading place', () => {
    const stories = [story('a', { inLibrary: true }), story('b', { inLibrary: true }), story('c')]
    const model = buildStoryShelf({ stories, continueReading: [reading('b')], facets, filter: NO_FILTER, coverUrls: {} })
    expect(model.library.map((item) => item.id)).toEqual(['b', 'a'])
    expect(model.library[0]?.reading?.chapterNumber).toBe(3)
    expect(model.library[1]?.reading).toBeNull()
  })

  it('shows no reading place in the discover list (S31 Khám phá)', () => {
    const model = buildStoryShelf({ stories: [story('b', { inLibrary: true })], continueReading: [reading('b')], facets, filter: NO_FILTER, coverUrls: {} })
    expect(model.discover[0]?.reading).toBeNull()
  })

  it('filters both lists by what the filter sheet holds', () => {
    const stories = [story('a', { inLibrary: true }), story('b', { inLibrary: true, isLearnable: false })]
    const model = buildStoryShelf({ stories, continueReading: [], facets, filter: { ...NO_FILTER, learnableOnly: true }, coverUrls: {} })
    expect(model.discover.map((item) => item.id)).toEqual(['a'])
    expect(model.library.map((item) => item.id)).toEqual(['a'])
    expect(model.total).toBe(2)
  })

  it('names the level and the language of a story and uses an uploaded cover when its address is known', () => {
    const model = buildStoryShelf({ stories: [story('a', { coverAssetId: 'asset-1', levelTagId: 'l2' })], continueReading: [], facets, filter: NO_FILTER, coverUrls: { 'asset-1': 'https://cdn/x.png' } })
    expect(model.discover[0]).toMatchObject({ level: 'Sơ cấp 2', titleLang: 'ko', image: 'https://cdn/x.png' })
  })

  it('offers only the levels and genres the stories use', () => {
    const model = buildStoryShelf({ stories: [story('a', { levelTagId: 'l2' })], continueReading: [], facets, filter: NO_FILTER, coverUrls: {} })
    expect(model.levels).toEqual(['Sơ cấp 2'])
    expect(model.tags).toEqual([])
  })

  it('keeps the most recent unfinished story on the stage, with when it was read', () => {
    const stories = [story('a', { inLibrary: true }), story('b', { inLibrary: true })]
    const model = buildStoryShelf({ stories, continueReading: [reading('a', { isFinished: true, percent: 100 }), reading('b', { readAt: '2026-12-20T00:00:00.000Z' })], facets, filter: NO_FILTER, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'continue', readAt: '2026-12-20T00:00:00.000Z', story: { id: 'b', reading: { chapterId: 'b-c3', percent: 25 } } })
  })

  it('invites the first library story never opened, then the newest never opened, never one without chapters (ST-C-READ-START)', () => {
    const finished = (id: string) => reading(id, { isFinished: true, percent: 100 })
    const pick = (stories: StorySummary[], continueReading: ContinueReadingStory[], openedIds: string[] = []) => buildStoryShelf({ stories, continueReading, openedIds, facets, filter: NO_FILTER, coverUrls: {} }).stage
    expect(pick([story('a'), story('b', { inLibrary: true }), story('c', { inLibrary: true })], [finished('b')])).toMatchObject({ kind: 'start', inLibrary: true, story: { id: 'c' } })
    expect(pick([story('a'), story('b'), story('c', { inLibrary: true })], [finished('c')], ['a'])).toMatchObject({ kind: 'start', inLibrary: false, story: { id: 'b' } })
    expect(pick([story('a', { inLibrary: true, chapterCount: 0 }), story('c')], [])).toMatchObject({ inLibrary: false, story: { id: 'c' } })
    expect(pick([story('a')], [finished('a')])).toBeNull()
  })

  it('keeps the stage whatever the filters say', () => {
    const model = buildStoryShelf({ stories: [story('a', { isLearnable: false }), story('b')], continueReading: [], facets, filter: { ...NO_FILTER, learnableOnly: true }, coverUrls: {} })
    expect(model.stage).toMatchObject({ kind: 'start', story: { id: 'a' } })
  })
})

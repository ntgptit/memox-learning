import { describe, expect, it } from 'vitest'

import type { StoryDetail, StoryFacets } from '../data/story-repository'
import { START_POSITION } from '../domain/reading-position'
import type { StorySummary } from '../domain/story-catalogue'

import { buildStoryPageModel } from './story-page-model'

const facets: StoryFacets = {
  languages: [{ id: 3, code: 'ko', name: 'Korean' }],
  allLanguages: [
    { id: 2, code: 'vi', name: 'Vietnamese' },
    { id: 3, code: 'ko', name: 'Korean' },
  ],
  levels: [{ id: 'l2', kind: 'level', name: 'Sơ cấp 2' }],
  tags: [{ id: 'g1', kind: 'genre', name: 'Đời thường' }],
}

const story: StorySummary = {
  id: 's1',
  title: '강릉행 기차표',
  description: 'Jimin theo bà đi tàu.',
  coverAssetId: 'asset',
  illustrationKey: null,
  textLanguageId: 3,
  levelTagId: 'l2',
  tagIds: ['g1'],
  isLearnable: true,
  isCompleted: false,
  firstPublishedAt: null,
  chapterCount: 3,
  inLibrary: true,
  likeCount: 214,
}

const NOW = new Date('2026-12-09T02:00:00Z')

function detail(overrides: Partial<StoryDetail> = {}): StoryDetail {
  return {
    story,
    chapters: [
      { id: 'c1', position: 1, title: '봄방학', wordCount: 100, firstPublishedAt: '2026-11-01T00:00:00Z' },
      { id: 'c2', position: 2, title: '할머니의 편지', wordCount: 100, firstPublishedAt: '2026-11-01T00:00:00Z' },
      { id: 'c3', position: 3, title: '기차 안에서', wordCount: 100, firstPublishedAt: '2026-12-08T00:00:00Z' },
    ],
    position: { ...START_POSITION, chapterId: 'c2', ratio: 0.4, readChapterIds: ['c1'] },
    chapterPlaces: {},
    translationLanguages: [
      { id: 2, code: 'vi' },
      { id: 4, code: 'en' },
    ],
    ...overrides,
  }
}

describe('buildStoryPageModel (S32)', () => {
  it('shows every chapter left part-read as being read, not only the last one (AC-ST24)', () => {
    const place = { paragraphId: 'p7', charOffset: 12, paragraphPosition: 7, ratio: 0.7, readAt: '2026-12-08T00:00:00Z' }
    const model = buildStoryPageModel({ detail: detail({ position: { ...START_POSITION, chapterId: 'c3', paragraphId: 'p1', paragraphPosition: 1 }, chapterPlaces: { c2: place } }), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' })
    expect(model.chapters.map((chapter) => chapter.state)).toEqual(['unread', 'current', 'current'])
    expect(model.resume).toEqual({ kind: 'continue', chapterId: 'c3', number: 3 })
  })

  it('names the level, the genres and what the story offers, in the story language', () => {
    const model = buildStoryPageModel({ detail: detail(), facets, coverUrls: { asset: 'https://cdn/c.png' }, now: NOW, uiLocale: 'vi' })
    expect(model).toMatchObject({ title: '강릉행 기차표', titleLang: 'ko', level: 'Sơ cấp 2', genres: ['Đời thường'], parallel: true, glossary: true, image: 'https://cdn/c.png', likeCount: 214 })
  })

  it('continues the chapter being read (ACT-C-STORY-READ, STY-13)', () => {
    expect(buildStoryPageModel({ detail: detail(), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' }).resume).toEqual({ kind: 'continue', chapterId: 'c2', number: 2 })
  })

  it('starts at the first chapter when nothing was read', () => {
    expect(buildStoryPageModel({ detail: detail({ position: START_POSITION }), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' }).resume).toEqual({ kind: 'start', chapterId: 'c1' })
  })

  it('marks each chapter read, being read or new, numbered in reading order', () => {
    const { chapters } = buildStoryPageModel({ detail: detail(), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' })
    expect(chapters.map((chapter) => [chapter.number, chapter.state])).toEqual([
      [1, 'read'],
      [2, 'current'],
      [3, 'new'],
    ])
  })

  it('offers no translation or glossary for a story that is not learnable', () => {
    const model = buildStoryPageModel({ detail: detail({ story: { ...story, isLearnable: false } }), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' })
    expect(model).toMatchObject({ parallel: false, glossary: false, wordPair: null })
  })

  it('collects words into the deck pair of the reading language (STY-75)', () => {
    expect(buildStoryPageModel({ detail: detail(), facets, coverUrls: {}, now: NOW, uiLocale: 'en' }).wordPair).toEqual({ firstLanguageId: 3, secondLanguageId: 4 })
    expect(buildStoryPageModel({ detail: detail(), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' }).wordPair).toEqual({ firstLanguageId: 3, secondLanguageId: 2 })
  })

  it('computes per-chapter reading minutes and overall chapter progress counts', () => {
    const model = buildStoryPageModel({
      detail: detail({
        chapters: [
          { id: 'c1', position: 1, title: '봄방학', wordCount: 0, firstPublishedAt: '2026-11-01T00:00:00Z' },
          { id: 'c2', position: 2, title: '할머니의 편지', wordCount: 100, firstPublishedAt: '2026-11-01T00:00:00Z' },
          { id: 'c3', position: 3, title: '기차 안에서', wordCount: 450, firstPublishedAt: '2026-12-08T00:00:00Z' },
        ],
      }),
      facets,
      coverUrls: {},
      now: NOW,
      uiLocale: 'vi',
    })
    expect(model.chapters.map((chapter) => [chapter.wordCount, chapter.readingMinutes])).toEqual([
      [0, 0],
      [100, 1],
      [450, 3],
    ])
    expect(model.readCount).toBe(1)
    expect(model.progressPercent).toBe(33)
  })

  it('reports zero progress when no chapters are read or chapter list is empty', () => {
    const unread = buildStoryPageModel({ detail: detail({ position: START_POSITION }), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' })
    expect(unread.readCount).toBe(0)
    expect(unread.progressPercent).toBe(0)
    const empty = buildStoryPageModel({ detail: detail({ chapters: [], position: START_POSITION }), facets, coverUrls: {}, now: NOW, uiLocale: 'vi' })
    expect(empty.readCount).toBe(0)
    expect(empty.progressPercent).toBe(0)
  })
})

import { describe, expect, it } from 'vitest'

import { START_POSITION } from './reading-position'
import type { StorySummary } from './story-catalogue'
import { chapterPlace, chapterState, imageAssetIdsOf, libraryStories, readingStories } from './story-reading'

const chapters = [
  { id: 'c3', position: 7, title: 'Three', firstPublishedAt: null },
  { id: 'c1', position: 2, title: 'One', firstPublishedAt: null },
  { id: 'c2', position: 4, title: 'Two', firstPublishedAt: null },
]

function story(id: string, inLibrary: boolean): StorySummary {
  return {
    id, title: id, description: '', coverAssetId: null, illustrationKey: null, textLanguageId: 1, levelTagId: null, tagIds: [],
    isLearnable: false, isCompleted: false, firstPublishedAt: null, chapterCount: 1, inLibrary, likeCount: 0,
  }
}

describe('chapterPlace', () => {
  it('numbers chapters by published order, not by position, with neighbours', () => {
    const place = chapterPlace(chapters, 'c2')
    expect([place.number, place.previous?.id, place.current?.id, place.next?.id]).toEqual([2, 'c1', 'c2', 'c3'])
  })

  it('has no neighbour past either end and nothing for an unknown chapter', () => {
    expect(chapterPlace(chapters, 'c1').previous).toBeNull()
    expect(chapterPlace(chapters, 'c3').next).toBeNull()
    expect(chapterPlace(chapters, 'gone')).toEqual({ number: 0, current: null, previous: null, next: null })
  })
})

describe('chapterState', () => {
  const now = new Date('2026-12-06T12:00:00.000Z')
  const chapter = { id: 'c1', position: 1, title: 'One', firstPublishedAt: '2026-12-02T00:00:00.000Z' }

  it('marks read before current, and current before new', () => {
    expect(chapterState(chapter, { ...START_POSITION, chapterId: 'c1', readChapterIds: ['c1'] }, now, {})).toBe('read')
    expect(chapterState(chapter, { ...START_POSITION, chapterId: 'c1', paragraphId: 'p1', paragraphPosition: 1 }, now, {})).toBe('current')
    expect(chapterState(chapter, START_POSITION, now, {})).toBe('new')
  })

  it('marks every chapter with a place of its own as current, not only the last one read (AC-ST24)', () => {
    const place = { paragraphId: 'p7', charOffset: 12, paragraphPosition: 7, ratio: 0.7, readAt: '2026-12-05T00:00:00.000Z' }
    expect(chapterState(chapter, { ...START_POSITION, chapterId: 'c9' }, now, { c1: place })).toBe('current')
    expect(chapterState(chapter, { ...START_POSITION, chapterId: 'c9', readChapterIds: ['c1'] }, now, { c1: place })).toBe('read')
  })

  it('is plain once older than a week or without a publish date', () => {
    expect(chapterState({ ...chapter, firstPublishedAt: '2026-11-20T00:00:00.000Z' }, START_POSITION, now, {})).toBe('unread')
    expect(chapterState({ ...chapter, firstPublishedAt: null }, START_POSITION, now, {})).toBe('unread')
  })

  it('is not being read after a reset, even where the story stopped (STY-20)', () => {
    expect(chapterState({ ...chapter, firstPublishedAt: null }, { ...START_POSITION, chapterId: 'c1', readAt: now.toISOString() }, now, {})).toBe('unread')
  })
})

describe('catalogue rows', () => {
  const stories = [story('a', false), story('b', true), story('c', true)]

  it('keeps the reading order and skips stories no longer published', () => {
    expect(readingStories(stories, ['c', 'gone', 'a']).map((item) => item.id)).toEqual(['c', 'a'])
  })

  it('lists the library in catalogue order', () => {
    expect(libraryStories(stories).map((item) => item.id)).toEqual(['b', 'c'])
  })
})

describe('imageAssetIdsOf', () => {
  it('lists each image file once', () => {
    expect(imageAssetIdsOf([{ kind: 'image', assetId: 'm1' }, { kind: 'text' }, { kind: 'image', assetId: 'm1' }, { kind: 'image', assetId: 'm2' }])).toEqual(['m1', 'm2'])
  })
})

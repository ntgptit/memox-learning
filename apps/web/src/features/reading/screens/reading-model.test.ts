import { describe, expect, it } from 'vitest'

import type { EbookSummary } from '@/features/ebooks'
import type { StoryShelfData, StoryShelfItem } from '@/features/stories'

import type { ReadSearch } from '../domain/read-search'

import { buildReadingModel, type ReadingSource } from './reading-model'

function book(id: string, over: Partial<EbookSummary> = {}): EbookSummary {
  return {
    id, seriesId: 's1', seriesTitle: 'Tiếng Hàn tổng hợp', slug: id, title: id, level: 'Sơ cấp 1', templateKey: 't', fidelityTier: 'crafted_page', sourceLanguageId: 5,
    coverMediaId: null, chapterCount: 16, inLibrary: false, downloadedOnDevice: false, lastChapterId: null, lastReadAt: null, completionPct: 0, ...over,
  }
}

function story(id: string, over: Partial<StoryShelfItem> = {}): StoryShelfItem {
  return { id, title: id, titleLang: 'ko', level: 'Sơ cấp 1', image: undefined, illustrationKey: null, chapterCount: 12, reading: null, ...over }
}

function shelf(over: Partial<StoryShelfData> = {}): StoryShelfData {
  return { total: 2, stage: null, discover: [story('st1'), story('st2', { level: 'Trung cấp 1' })], library: [], levels: ['Sơ cấp 1', 'Trung cấp 1'], tags: [], languages: [], ...over }
}

function model(search: ReadSearch, over: Partial<ReadingSource> = {}) {
  return buildReadingModel({
    search,
    books: { status: 'ready', localReady: true, series: [], books: [book('b1'), book('b2', { level: 'Sơ cấp 2' }), book('b3', { seriesId: 's2', seriesTitle: 'Ngữ pháp', level: 'Sơ cấp 2' })] },
    stories: { status: 'ready', shelf: shelf() },
    ...over,
  })
}

const readingStory = (readAt: string): StoryShelfData['stage'] => ({
  kind: 'continue',
  story: { ...story('st1'), reading: { chapterId: 'c3', chapterNumber: 3, chapterCount: 12, percent: 20, isFinished: false } },
  readAt,
})
const readingBook = book('b1', { lastChapterId: 'ch1', lastReadAt: '2026-12-20T10:00:00.000Z', completionPct: 30 })

function stage(books: Partial<ReadingSource['books']>, stories: Partial<ReadingSource['stories']> = {}, search: ReadSearch = {}) {
  return model(search, {
    books: { status: 'ready', localReady: true, series: [], books: [], ...books },
    stories: { status: 'ready', shelf: shelf({ total: 0, discover: [] }), ...stories },
  }).stage
}

describe('the dark block of the Read page (ACT-C-READ-CONTINUE)', () => {
  it('holds whatever was read last, a book or a story', () => {
    const later = { shelf: shelf({ stage: readingStory('2026-12-20T18:00:00+07:00') }) }
    const earlier = { shelf: shelf({ stage: readingStory('2026-12-20T16:00:00+07:00') }) }
    expect(stage({ books: [readingBook] }, later)).toMatchObject({ kind: 'story', stage: { story: { id: 'st1' } } })
    expect(stage({ books: [readingBook] }, earlier)).toMatchObject({ kind: 'book', stage: { kind: 'continue', book: { id: 'b1' } } })
  })

  it('keeps the same item whatever the filters of the shelves say', () => {
    expect(stage({ books: [readingBook] }, {}, { kind: 'story', level: 'Trung cấp 1', tab: 'library' })).toMatchObject({ kind: 'book', stage: { book: { id: 'b1' } } })
  })

  it('prefers a story in progress to a finished book and to an invitation', () => {
    const stories = { shelf: shelf({ stage: readingStory('2026-12-01T00:00:00.000Z') }) }
    expect(stage({ books: [{ ...readingBook, completionPct: 100 }] }, stories).kind).toBe('story')
    expect(stage({ books: [book('b2')] }, stories).kind).toBe('story')
  })

  it('invites a book, then a story, when nothing is being read (ST-C-READ-START)', () => {
    const newest: StoryShelfData['stage'] = { kind: 'start', story: story('st2'), inLibrary: false }
    expect(stage({ books: [book('b2')] }, { shelf: shelf({ stage: newest }) })).toMatchObject({ kind: 'book', stage: { kind: 'start' } })
    expect(stage({}, { shelf: shelf({ stage: newest }) })).toEqual({ kind: 'story', stage: newest })
  })

  it('waits for both parts, so the block does not change under the reader', () => {
    expect(stage({ books: [readingBook] }, { status: 'loading', shelf: null }).kind).toBe('loading')
  })

  it('uses the part that loaded, and says so only when there is nothing to offer (ST-C-READ-ERROR)', () => {
    expect(stage({ books: [readingBook] }, { status: 'error', shelf: null }).kind).toBe('book')
    expect(stage({ status: 'error' }).kind).toBe('error')
  })

  it('tells nothing published, no lesson yet and everything read apart', () => {
    expect(stage({}).kind).toBe('empty')
    expect(stage({ books: [book('b1', { chapterCount: 0 })] }).kind).toBe('noLesson')
    expect(stage({}, { shelf: shelf() }).kind).toBe('allRead')
    expect(stage({ books: [{ ...readingBook, completionPct: 100 }] }).kind).toBe('allRead')
  })
})

describe('buildReadingModel (SCR-C-READ)', () => {
  it('puts one shelf per series and the stories on one page, the levels of both in one list', () => {
    const page = model({})
    expect(page.books?.shelves.map((item) => [item.title, item.books.length])).toEqual([['Tiếng Hàn tổng hợp', 2], ['Ngữ pháp', 1]])
    expect(page.stories?.items.map((item) => item.id)).toEqual(['st1', 'st2'])
    expect(page.levels).toEqual(['Sơ cấp 1', 'Trung cấp 1', 'Sơ cấp 2'])
    expect(page.notice).toBeNull()
  })

  it('filters books and stories by the same level name (ACT-C-READ-LEVEL)', () => {
    const page = model({ level: 'Sơ cấp 1' })
    expect(page.books?.shelves.flatMap((item) => item.books.map(({ id }) => id))).toEqual(['b1'])
    expect(page.stories?.items.map((item) => item.id)).toEqual(['st1'])
  })

  it('ignores a level nobody has, and keeps it while a part still loads', () => {
    expect(model({ level: 'old-tag-id' }).level).toBeNull()
    expect(model({ level: 'Trung cấp 1' }, { stories: { status: 'loading', shelf: null } }).level).toBe('Trung cấp 1')
  })

  it('shows only the kind chosen, with its own levels (ACT-C-READ-KIND)', () => {
    const books = model({ kind: 'book' })
    expect(books.stories).toBeNull()
    expect(books.levels).toEqual(['Sơ cấp 1', 'Sơ cấp 2'])
    expect(model({ kind: 'story' }).books).toBeNull()
  })

  it('reads an empty library offline as empty, not as a failed load (ST-C-READ-LIBRARY-EMPTY)', () => {
    const offline = { status: 'error', localReady: true, books: [], series: [] } as const
    expect(model({ tab: 'library' }, { books: offline }).stage.kind).toBe('libraryEmpty')
    const bare = { books: offline, stories: { status: 'ready', shelf: shelf({ total: 0, discover: [] }) } } as const
    expect(model({ tab: 'library' }, bare)).toMatchObject({ notice: null, stage: { kind: 'libraryEmpty' } })
    expect(model({}, bare).stage.kind).toBe('error')
    expect(model({ tab: 'library' }, { books: { ...offline, localReady: false } }).books?.status).toBe('error')
    expect(model({}, { books: offline }).books?.status).toBe('error')
  })

  it('keeps one part usable when the other fails (ST-C-READ-ERROR)', () => {
    const page = model({}, { books: { status: 'error', localReady: true, books: [], series: [] } })
    expect(page.books?.status).toBe('error')
    expect(page.stories?.items).toHaveLength(2)
    expect(page.notice).toBeNull()
  })

  it('lists every saved book, also one still downloading, the last read first (ST-C-READ-LIBRARY)', () => {
    const page = model(
      { tab: 'library' },
      {
        books: {
          status: 'ready',
          localReady: true,
          series: [],
          books: [book('new'), book('saved', { inLibrary: true }), book('reading', { inLibrary: true, downloadedOnDevice: true, lastReadAt: '2026-12-20T00:00:00.000Z' })],
        },
        stories: { status: 'ready', shelf: shelf({ library: [story('mine')] }) },
      },
    )
    expect(page.books?.shelves.flatMap((item) => item.books.map(({ id }) => id))).toEqual(['reading', 'saved'])
    expect(page.stories?.items.map((item) => item.id)).toEqual(['mine'])
  })

  it('tells an empty page, an empty library and a filter without a match apart', () => {
    const none = { books: { status: 'ready', localReady: true, books: [], series: [] }, stories: { status: 'ready', shelf: shelf({ total: 0, discover: [], levels: [] }) } } as const
    expect(model({}, none)).toMatchObject({ notice: null, stage: { kind: 'empty' } })
    expect(model({ kind: 'story' }, { stories: { status: 'ready', shelf: shelf({ total: 0, discover: [], levels: [] }) } }).notice).toBe('empty')
    expect(model({ tab: 'library' }).notice).toBe('libraryEmpty')
    expect(model({ kind: 'story', q: 'zzz' }, { stories: { status: 'ready', shelf: shelf({ discover: [] }) } }).notice).toBe('noMatch')
    expect(model({}, { ...none, stories: { status: 'loading', shelf: null } }).notice).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'

import {
  buildContinueEbooks,
  readableChapterIdsByBook,
  reconcileContinueEbooks,
  type ContinueEbookSource,
  type ContinueReadingEbook,
} from './continue-ebook-model'

const books: ContinueEbookSource['books'] = [
  { id: 'eb-1', title: 'Sơ cấp 1', seriesTitle: 'Tiếng Hàn tổng hợp', level: 'Sơ cấp 1', coverMediaId: null },
  { id: 'eb-2', title: 'Sơ cấp 2', seriesTitle: 'Tiếng Hàn tổng hợp', level: 'Sơ cấp 2', coverMediaId: 'cover-2' },
  { id: 'eb-3', title: 'Chưa đọc', seriesTitle: '', level: null, coverMediaId: null },
]

const chapters: ContinueEbookSource['chapters'] = [
  { id: 'a1', ebookId: 'eb-1', chapterNumber: 1, title: 'Bài 1', publishedRevisionId: 'r-a1' },
  { id: 'a2', ebookId: 'eb-1', chapterNumber: 2, title: 'Bài 2', publishedRevisionId: 'r-a2' },
  { id: 'b1', ebookId: 'eb-2', chapterNumber: 1, title: 'Bài 1', publishedRevisionId: 'r-b1' },
  { id: 'c1', ebookId: 'eb-3', chapterNumber: 1, title: 'Bài 1', publishedRevisionId: 'r-c1' },
]

describe('buildContinueEbooks', () => {
  it('lists only books with a readable reading event, newest first, with finish state and first chapter', () => {
    const result = buildContinueEbooks(
      {
        books,
        chapters,
        bookProgress: [
          { ebookId: 'eb-1', chapterId: 'a-hidden', readAt: '2026-12-16T00:00:00.000Z', updatedAt: null },
          { ebookId: 'eb-2', chapterId: 'b1', readAt: '2026-12-14T00:00:00.000Z', updatedAt: null },
        ],
        chapterProgress: [
          { ebookId: 'eb-1', chapterId: 'a1', completionPct: 100, readAt: '2026-12-10T00:00:00.000Z', updatedAt: null },
          { ebookId: 'eb-1', chapterId: 'a2', completionPct: 99, readAt: '2026-12-15T00:00:00.000Z', updatedAt: null },
          { ebookId: 'eb-2', chapterId: 'b1', completionPct: 100, readAt: '2026-12-14T00:00:00.000Z', updatedAt: null },
        ],
      },
      4,
    )
    expect(result).toEqual([
      expect.objectContaining({ ebookId: 'eb-1', chapterId: 'a2', readAt: '2026-12-15T00:00:00.000Z', completionPct: 99, isFinished: false, firstChapterId: 'a1', chapterCount: 2 }),
      expect.objectContaining({ ebookId: 'eb-2', chapterId: 'b1', completionPct: 100, isFinished: true, firstChapterId: 'b1', coverMediaId: 'cover-2' }),
    ])
    expect(result.map((item) => item.ebookId)).not.toContain('eb-3')
  })

  it('respects the limit', () => {
    const result = buildContinueEbooks(
      {
        books,
        chapters,
        bookProgress: [
          { ebookId: 'eb-1', chapterId: 'a1', readAt: '2026-12-10T00:00:00.000Z', updatedAt: null },
          { ebookId: 'eb-2', chapterId: 'b1', readAt: '2026-12-11T00:00:00.000Z', updatedAt: null },
        ],
        chapterProgress: [],
      },
      1,
    )
    expect(result.map((item) => item.ebookId)).toEqual(['eb-2'])
  })
})

function row(ebookId: string, chapterId: string, readAt: string, completionPct = 40): ContinueReadingEbook {
  return {
    ebookId,
    title: ebookId,
    seriesTitle: '',
    level: null,
    coverMediaId: null,
    chapterId,
    chapterNumber: 1,
    chapterTitle: chapterId,
    chapterCount: 2,
    completionPct,
    readAt,
    firstChapterId: 'A',
    isFinished: false,
  }
}

describe('reconcileContinueEbooks', () => {
  const readable = new Map([['e', new Set(['A'])]])

  it('keeps local rows untouched until an online snapshot exists', () => {
    const local = [row('e', 'B', '2026-12-16T00:00:00.000Z')]
    expect(reconcileContinueEbooks(local, null, { includeOnlineOnly: true, limit: 4 })).toEqual(local)
  })

  it('drops a local row on a chapter the server hid in a fresh snapshot and resumes at the online readable chapter', () => {
    const online = { rows: [row('e', 'A', '2026-12-14T00:00:00.000Z')], readableChapterIdsByBook: readable }
    const result = reconcileContinueEbooks([row('e', 'B', '2026-12-16T00:00:00.000Z', 55)], online, { includeOnlineOnly: true, limit: 4 })
    expect(result.map((item) => [item.ebookId, item.chapterId, item.readAt])).toEqual([['e', 'A', '2026-12-14T00:00:00.000Z']])
  })

  it('drops the whole book when the server no longer lists it and nothing else is readable', () => {
    const online = { rows: [], readableChapterIdsByBook: new Map<string, Set<string>>() }
    expect(reconcileContinueEbooks([row('e', 'A', '2026-12-16T00:00:00.000Z')], online, { includeOnlineOnly: true, limit: 4 })).toEqual([])
  })

  it('keeps a newer local event on a readable chapter and only adds online-only books from a fresh snapshot', () => {
    const online = {
      rows: [row('e', 'A', '2026-12-10T00:00:00.000Z'), row('other', 'X', '2026-12-15T00:00:00.000Z')],
      readableChapterIdsByBook: new Map([['e', new Set(['A'])], ['other', new Set(['X'])]]),
    }
    const local = [row('e', 'A', '2026-12-16T00:00:00.000Z', 70)]
    expect(reconcileContinueEbooks(local, online, { includeOnlineOnly: false, limit: 4 }).map((item) => [item.ebookId, item.completionPct])).toEqual([
      ['e', 70],
    ])
    expect(reconcileContinueEbooks(local, online, { includeOnlineOnly: true, limit: 1 }).map((item) => item.ebookId)).toEqual(['e'])
    expect(reconcileContinueEbooks(local, online, { includeOnlineOnly: true, limit: 4 }).map((item) => item.ebookId)).toEqual(['e', 'other'])
  })

  it('finished B first now hidden: the replay target falls back to the online first chapter A, never B', () => {
    const local = [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'B', isFinished: true }]
    const online = { rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'A', isFinished: true }], readableChapterIdsByBook: readable }
    const [merged] = reconcileContinueEbooks(local, online, { includeOnlineOnly: true, limit: 4 })
    expect([merged?.chapterId, merged?.firstChapterId]).toEqual(['A', 'A'])
    const withoutOnlineRow = reconcileContinueEbooks(local, { rows: [], readableChapterIdsByBook: readable }, { includeOnlineOnly: true, limit: 4 })
    expect(withoutOnlineRow[0]?.firstChapterId).toBe('A')
  })

  it('SQLite hides B, stale API: a snapshot from an older epoch never overrides the local A while pending or after a failed refetch', () => {
    const local = [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z'), firstChapterId: 'A' }]
    const stale = {
      rows: [{ ...row('e', 'B', '2026-12-16T00:00:00.000Z'), firstChapterId: 'A' }],
      readableChapterIdsByBook: new Map([['e', new Set(['A', 'B'])]]),
    }
    const [pending] = reconcileContinueEbooks(local, stale, { includeOnlineOnly: false, limit: 4 })
    expect([pending?.chapterId, pending?.readAt]).toEqual(['A', '2026-12-14T00:00:00.000Z'])
    const refreshed = { rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z'), firstChapterId: 'A' }], readableChapterIdsByBook: readable }
    expect(reconcileContinueEbooks(local, refreshed, { includeOnlineOnly: true, limit: 4 }).map((item) => item.chapterId)).toEqual(['A'])
  })

  it('B,A -> C,A replay: a stale snapshot never lends B as the replay target while pending or after a failed refetch', () => {
    const local = [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'C', isFinished: true }]
    const stale = {
      rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'B', isFinished: true }],
      readableChapterIdsByBook: new Map([['e', new Set(['B', 'A'])]]),
    }
    for (const attempt of ['pending', 'reject']) {
      const [merged] = reconcileContinueEbooks(local, stale, { includeOnlineOnly: false, limit: 4 })
      expect([attempt, merged?.chapterId, merged?.firstChapterId]).toEqual([attempt, 'A', 'C'])
    }
    const fresh = {
      rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'C', isFinished: true }],
      readableChapterIdsByBook: new Map([['e', new Set(['C', 'A'])]]),
    }
    const [refetched] = reconcileContinueEbooks(local, fresh, { includeOnlineOnly: true, limit: 4 })
    expect([refetched?.chapterId, refetched?.firstChapterId]).toEqual(['A', 'C'])
  })

  it('old B only -> A: a stale snapshot that only knows B never brings B back over the local A', () => {
    const local = [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z'), firstChapterId: 'A' }]
    const stale = {
      rows: [{ ...row('e', 'B', '2026-12-16T00:00:00.000Z'), firstChapterId: 'B' }],
      readableChapterIdsByBook: new Map([['e', new Set(['B'])]]),
    }
    const [merged] = reconcileContinueEbooks(local, stale, { includeOnlineOnly: false, limit: 4 })
    expect([merged?.chapterId, merged?.firstChapterId]).toEqual(['A', 'A'])
    const fresh = { rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z'), firstChapterId: 'A' }], readableChapterIdsByBook: readable }
    const [refetched] = reconcileContinueEbooks(local, fresh, { includeOnlineOnly: true, limit: 4 })
    expect([refetched?.chapterId, refetched?.firstChapterId]).toEqual(['A', 'A'])
  })

  it('a stale snapshot still honours the limit on local rows', () => {
    const local = [row('e', 'A', '2026-12-16T00:00:00.000Z'), row('f', 'A', '2026-12-15T00:00:00.000Z')]
    const stale = { rows: [], readableChapterIdsByBook: new Map<string, Set<string>>() }
    expect(reconcileContinueEbooks(local, stale, { includeOnlineOnly: false, limit: 1 }).map((item) => item.ebookId)).toEqual(['e'])
  })

  it('maps every visible book to its readable chapters, including books with none', () => {
    const map = readableChapterIdsByBook(books, chapters)
    expect([...(map.get('eb-1') ?? [])]).toEqual(['a1', 'a2'])
    expect(map.has('eb-3')).toBe(true)
    expect(map.has('missing')).toBe(false)
  })

  it('keeps reconciling an unchanged book e when only another book f changes epoch, for both continue and replay', () => {
    const onlineContinue = {
      rows: [row('e', 'A', '2026-12-14T00:00:00.000Z')],
      readableChapterIdsByBook: new Map([['e', new Set(['A'])]]),
    }
    const localAfterFRemoved = [row('e', 'B', '2026-12-16T00:00:00.000Z')]
    const freshBooks = new Set(['e'])
    const pendingContinue = reconcileContinueEbooks(localAfterFRemoved, onlineContinue, {
      includeOnlineOnly: false,
      freshBookIds: freshBooks,
      limit: 4,
    })
    expect(pendingContinue.map((item) => [item.ebookId, item.chapterId])).toEqual([['e', 'A']])

    const onlineReplay = {
      rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'A', isFinished: true }],
      readableChapterIdsByBook: new Map([['e', new Set(['A'])]]),
    }
    const localReplayAfterFRemoved = [{ ...row('e', 'A', '2026-12-16T00:00:00.000Z', 100), firstChapterId: 'B', isFinished: true }]
    const pendingReplay = reconcileContinueEbooks(localReplayAfterFRemoved, onlineReplay, {
      includeOnlineOnly: false,
      freshBookIds: freshBooks,
      limit: 4,
    })
    expect(pendingReplay.map((item) => [item.ebookId, item.chapterId, item.firstChapterId])).toEqual([['e', 'A', 'A']])

    const changedBookNotFresh = reconcileContinueEbooks(
      [{ ...row('e', 'A', '2026-12-16T00:00:00.000Z', 100), firstChapterId: 'C', isFinished: true }],
      {
        rows: [{ ...row('e', 'A', '2026-12-14T00:00:00.000Z', 100), firstChapterId: 'B', isFinished: true }],
        readableChapterIdsByBook: new Map([['e', new Set(['A', 'B'])]]),
      },
      { includeOnlineOnly: false, freshBookIds: new Set(['other']), limit: 4 },
    )
    expect(changedBookNotFresh.map((item) => [item.ebookId, item.firstChapterId])).toEqual([['e', 'C']])
  })
})

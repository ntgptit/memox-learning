import { describe, expect, it } from 'vitest'

import { mergeEbookDetail, mergeShelfBooks, mergeStoredAnswers, parseTimestampMs } from './ebook-merge'
import type { EbookChapterState, EbookChapterSummary, EbookDetailData, EbookSummary } from './ebook-models'
import { resolveDetailResume } from './ebook-resume'

function summary(over: Partial<EbookSummary> = {}): EbookSummary {
  return {
    id: 'eb-1',
    seriesId: 's1',
    seriesTitle: 'Tiếng Hàn tổng hợp',
    slug: 'book-1',
    title: 'Sơ cấp 1',
    level: 'Sơ cấp 1',
    templateKey: 'korean-general/book-1',
    fidelityTier: 'crafted_page',
    sourceLanguageId: 5,
    coverMediaId: null,
    chapterCount: 2,
    inLibrary: false,
    downloadedOnDevice: false,
    lastChapterId: null,
    lastReadAt: null,
    completionPct: 0,
    ...over,
  }
}

function chapter(id: string, number: number, over: Partial<EbookChapterSummary> = {}): EbookChapterSummary {
  return {
    id,
    ebookId: 'eb-1',
    chapterNumber: number,
    title: `Bài ${String(number)}`,
    pageLabelRange: null,
    publishedRevisionId: `rev-${id}`,
    estimatedSizeBytes: null,
    completionPct: 0,
    lastReadAt: null,
    ...over,
  }
}

describe('ebook-merge', () => {
  it('parses ISO timestamps with varying fractional widths and timezone offsets accurately', () => {
    expect(parseTimestampMs(null)).toBe(0)
    expect(parseTimestampMs(undefined)).toBe(0)
    expect(parseTimestampMs('invalid')).toBe(0)
    expect(parseTimestampMs('2026-12-15T10:00:00.100Z')).toBe(parseTimestampMs('2026-12-15T10:00:00.1009+00:00'))
    expect(parseTimestampMs('2026-12-15T10:00:00.101+00:00')).toBeGreaterThan(
      parseTimestampMs('2026-12-15T10:00:00.100Z'),
    )
    expect(parseTimestampMs('2026-12-15T17:00:01+07:00')).toBeGreaterThan(
      parseTimestampMs('2026-12-15T10:00:00.999Z'),
    )
  })

  it('merges .100Z vs .1009+00:00 and resolves tombstones bidirectionally', () => {
    const mergedSameMs = mergeStoredAnswers(
      [
        {
          blockId: 'b1',
          itemId: 'i1',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['online'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.100Z',
          deletedAt: null,
        },
      ],
      [
        {
          blockId: 'b1',
          itemId: 'i1',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['local'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.1009+00:00',
          deletedAt: null,
        },
      ],
    )
    expect(JSON.parse(mergedSameMs[0]?.answerJson ?? '{}')).toEqual({ kind: 'choice', optionIds: ['local'] })

    const onlineTombstoneBeatsOlderLocal = mergeStoredAnswers(
      [
        {
          blockId: 'b1',
          itemId: 'i2',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:05:00.000+00:00',
          deletedAt: '2026-12-15T10:05:00.000+00:00',
        },
      ],
      [
        {
          blockId: 'b1',
          itemId: 'i2',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:01:00.000Z',
          deletedAt: null,
        },
      ],
    )
    expect(onlineTombstoneBeatsOlderLocal[0]?.deletedAt).toBe('2026-12-15T10:05:00.000+00:00')

    const localTombstoneBeatsOlderOnline = mergeStoredAnswers(
      [
        {
          blockId: 'b1',
          itemId: 'i3',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: true,
          clientEventAt: '2026-12-15T10:01:00.000+00:00',
          deletedAt: null,
        },
      ],
      [
        {
          blockId: 'b1',
          itemId: 'i3',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:02:00.000Z',
          deletedAt: '2026-12-15T10:02:00.000Z',
        },
      ],
    )
    expect(localTombstoneBeatsOlderOnline[0]?.deletedAt).toBe('2026-12-15T10:02:00.000Z')

    const onlineTombstoneBeatsSameMsLocalLive = mergeStoredAnswers(
      [
        {
          blockId: 'b1',
          itemId: 'i4',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:05:00.100+00:00',
          deletedAt: '2026-12-15T10:05:00.100+00:00',
        },
      ],
      [
        {
          blockId: 'b1',
          itemId: 'i4',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:05:00.100Z',
          deletedAt: null,
        },
      ],
    )
    expect(onlineTombstoneBeatsSameMsLocalLive[0]?.deletedAt).toBe('2026-12-15T10:05:00.100+00:00')
  })

  const NO_REVISIONS: ReadonlySet<string> = new Set()

  function state(id: string, over: Partial<EbookChapterState> = {}): EbookChapterState {
    return { id, ebookId: 'eb-1', publishedRevisionId: `rev-${id}`, completionPct: 0, ...over }
  }

  function detail(over: Partial<EbookDetailData> = {}): EbookDetailData {
    return { ebook: summary(), seriesDescription: null, chapters: [], translationLanguages: [], bookProgress: null, ...over }
  }

  it('never treats an online-only book or a book missing local revisions as downloaded', () => {
    const online = [summary({ id: 'eb-1', inLibrary: true }), summary({ id: 'eb-2', inLibrary: true })]
    const local = [summary({ id: 'eb-1', inLibrary: true, downloadedOnDevice: true })]
    const sources = {
      onlineChapters: [state('ch-a'), state('ch-x', { ebookId: 'eb-2' })],
      localChapters: [state('ch-a')],
      localRevisionIds: new Set(['rev-ch-a']),
    }
    expect(mergeShelfBooks(online, local, sources).map((book) => [book.id, book.inLibrary, book.downloadedOnDevice])).toEqual([
      ['eb-1', true, true],
      ['eb-2', true, false],
    ])
  })

  it('A -> A+B: a device holding only the old catalogue is no longer downloaded and shelf % matches detail', () => {
    const localBook = summary({ inLibrary: true, downloadedOnDevice: true, completionPct: 100, chapterCount: 1 })
    const onlineBook = summary({ inLibrary: true, completionPct: 50, chapterCount: 2 })
    const localRevisionIds = new Set(['rev-ch-a'])
    const shelf = mergeShelfBooks([onlineBook], [localBook], {
      onlineChapters: [state('ch-a', { completionPct: 100 }), state('ch-b')],
      localChapters: [state('ch-a', { completionPct: 100 })],
      localRevisionIds,
    })[0]
    expect(shelf).toMatchObject({ chapterCount: 2, downloadedOnDevice: false, completionPct: 50 })

    const merged = mergeEbookDetail(
      detail({ ebook: onlineBook, chapters: [chapter('ch-a', 1, { completionPct: 100 }), chapter('ch-b', 2)] }),
      detail({ ebook: localBook, chapters: [chapter('ch-a', 1, { completionPct: 100 })] }),
      true,
      localRevisionIds,
    )
    expect(merged.ebook).toMatchObject({ downloadedOnDevice: false, completionPct: 50, chapterCount: 2 })
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-a', 'ch-b'])
    expect(merged.ebook.completionPct).toBe(shelf?.completionPct)
  })

  it('[] -> [A]: a fresh online snapshot lists the first published chapter before PowerSync syncs it and offers to start reading', () => {
    const localBook = summary({ inLibrary: true, chapterCount: 0 })
    const onlineBook = summary({ inLibrary: true, chapterCount: 1 })
    const merged = mergeEbookDetail(
      detail({ ebook: onlineBook, chapters: [chapter('ch-a', 1)] }),
      detail({ ebook: localBook, chapters: [] }),
      true,
      NO_REVISIONS,
      { onlineIsFresh: true },
    )
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-a'])
    expect(merged.ebook).toMatchObject({ chapterCount: 1, completionPct: 0, downloadedOnDevice: false })
    expect(resolveDetailResume(merged)).toEqual({ chapterId: 'ch-a', isResuming: false })

    const shelf = mergeShelfBooks([onlineBook], [localBook], {
      onlineChapters: [state('ch-a')],
      localChapters: [],
      localRevisionIds: NO_REVISIONS,
      onlineIsFresh: true,
    })[0]
    expect(shelf).toMatchObject({ chapterCount: 1, completionPct: 0, downloadedOnDevice: false })
  })

  it('a stale snapshot keeps the detail header, list and device flag on the chapters SQLite still shows', () => {
    const localRevisionIds = new Set(['rev-ch-a'])
    const onlineBook = summary({ inLibrary: true, chapterCount: 2 })
    const localBook = summary({ inLibrary: true, downloadedOnDevice: true, chapterCount: 1 })
    const merged = mergeEbookDetail(
      detail({ ebook: onlineBook, chapters: [chapter('ch-b', 1, { completionPct: 30 }), chapter('ch-a', 2, { completionPct: 100 })] }),
      detail({ ebook: localBook, chapters: [chapter('ch-a', 2, { completionPct: 100 })] }),
      true,
      localRevisionIds,
      { onlineIsFresh: false },
    )
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-a'])
    expect(merged.ebook).toMatchObject({ chapterCount: 1, completionPct: 100, downloadedOnDevice: true })

    const shelf = mergeShelfBooks([onlineBook], [localBook], {
      onlineChapters: [state('ch-b', { completionPct: 30 }), state('ch-a', { completionPct: 100 })],
      localChapters: [state('ch-a', { completionPct: 100 })],
      localRevisionIds,
      onlineIsFresh: false,
    })[0]
    expect(shelf).toMatchObject({ chapterCount: 1, completionPct: 100, downloadedOnDevice: true })
    expect(shelf?.completionPct).toBe(merged.ebook.completionPct)
  })

  it('a fresh snapshot is the chapter authority: the server hiding B drops B even though SQLite still holds it', () => {
    const bookProgress = { ebookId: 'eb-1', chapterId: 'ch-b', pageId: null, blockId: null, readAt: '2026-12-16T00:00:00.000Z' }
    const merged = mergeEbookDetail(
      detail({ chapters: [chapter('ch-a', 1, { lastReadAt: '2026-12-14T00:00:00.000Z', completionPct: 40 })] }),
      detail({ chapters: [chapter('ch-a', 1), chapter('ch-b', 2, { lastReadAt: '2026-12-16T00:00:00.000Z' })], bookProgress }),
      true,
      NO_REVISIONS,
      { onlineIsFresh: true },
    )
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-a'])
    expect(resolveDetailResume(merged)).toEqual({ chapterId: 'ch-a', isResuming: true })
  })

  it('takes the per-chapter maximum of both sources instead of the maximum of two book percentages', () => {
    const shelf = mergeShelfBooks([summary({ completionPct: 50 })], [summary({ completionPct: 50 })], {
      onlineChapters: [state('ch-a', { completionPct: 100 }), state('ch-b')],
      localChapters: [state('ch-a'), state('ch-b', { completionPct: 100 })],
      localRevisionIds: NO_REVISIONS,
    })[0]
    expect(shelf?.completionPct).toBe(100)
  })

  it('ra -> ra2: a republished revision the device does not hold clears the downloaded flag until it arrives', () => {
    const book = summary({ inLibrary: true, downloadedOnDevice: true })
    const sources = (revisions: ReadonlySet<string>) => ({
      onlineChapters: [state('ch-a', { publishedRevisionId: 'ra2' })],
      localChapters: [state('ch-a', { publishedRevisionId: 'ra' })],
      localRevisionIds: revisions,
    })
    expect(mergeShelfBooks([book], [book], sources(new Set(['ra'])))[0]?.downloadedOnDevice).toBe(false)
    expect(mergeShelfBooks([book], [book], sources(new Set(['ra', 'ra2'])))[0]?.downloadedOnDevice).toBe(true)

    const onlineDetail = detail({ ebook: book, chapters: [chapter('ch-a', 1, { publishedRevisionId: 'ra2' })] })
    const localDetail = detail({ ebook: book, chapters: [chapter('ch-a', 1, { publishedRevisionId: 'ra' })] })
    expect(mergeEbookDetail(onlineDetail, localDetail, true, new Set(['ra'])).ebook.downloadedOnDevice).toBe(false)
    expect(mergeEbookDetail(onlineDetail, localDetail, true, new Set(['ra', 'ra2'])).ebook.downloadedOnDevice).toBe(true)
  })

  it('A -> A+B then PowerSync catches up: the flag returns to true once every current revision is local', () => {
    const book = summary({ inLibrary: true })
    const onlineChapters = [state('ch-a'), state('ch-b')]
    const before = mergeShelfBooks([book], [book], { onlineChapters, localChapters: [state('ch-a')], localRevisionIds: new Set(['rev-ch-a']) })
    const after = mergeShelfBooks([book], [book], {
      onlineChapters,
      localChapters: [state('ch-a'), state('ch-b')],
      localRevisionIds: new Set(['rev-ch-a', 'rev-ch-b']),
    })
    expect([before[0]?.downloadedOnDevice, after[0]?.downloadedOnDevice]).toEqual([false, true])
  })

  it('uses the device coverage when the online catalogue lists no published revision to compare', () => {
    const book = summary({ inLibrary: true })
    const sources = { onlineChapters: [state('ch-a', { publishedRevisionId: null })], localChapters: [state('ch-a')], localRevisionIds: NO_REVISIONS }
    expect(mergeShelfBooks([book], [{ ...book, downloadedOnDevice: true }], sources)[0]?.downloadedOnDevice).toBe(true)
    expect(mergeShelfBooks([book], [book], sources)[0]?.downloadedOnDevice).toBe(false)
    expect(mergeShelfBooks([book], [], sources)[0]?.downloadedOnDevice).toBe(false)
  })

  it('falls back to the other source chapter when the newer source has no resumable chapter', () => {
    const online = [summary({ lastChapterId: null, lastReadAt: '2026-12-16T00:00:00.000Z' })]
    const local = [summary({ lastChapterId: 'ch-a', lastReadAt: '2026-12-10T00:00:00.000Z' })]
    const sources = { onlineChapters: [state('ch-a')], localChapters: [state('ch-a')], localRevisionIds: NO_REVISIONS }
    expect(mergeShelfBooks(online, local, sources)[0]).toMatchObject({ lastChapterId: 'ch-a', lastReadAt: '2026-12-10T00:00:00.000Z' })
  })

  it('server hid B before SQLite synced it: the hero resumes at A, never at the stale local B', () => {
    const online = [summary({ lastChapterId: 'ch-a', lastReadAt: '2026-12-14T00:00:00.000Z' })]
    const local = [summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })]
    const merged = mergeShelfBooks(online, local, {
      onlineChapters: [state('ch-a')],
      localChapters: [state('ch-a'), state('ch-b')],
      localRevisionIds: NO_REVISIONS,
    })
    expect(merged[0]).toMatchObject({ lastChapterId: 'ch-a', lastReadAt: '2026-12-14T00:00:00.000Z' })
  })

  it('SQLite hid B after the online snapshot was taken: the stale online B is dropped in favour of A', () => {
    const online = [summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })]
    const local = [summary({ lastChapterId: 'ch-a', lastReadAt: '2026-12-14T00:00:00.000Z' })]
    const merged = mergeShelfBooks(online, local, {
      onlineChapters: [state('ch-a'), state('ch-b')],
      localChapters: [state('ch-a')],
      localRevisionIds: NO_REVISIONS,
      onlineIsFresh: false,
    })
    expect(merged[0]).toMatchObject({ lastChapterId: 'ch-a', lastReadAt: '2026-12-14T00:00:00.000Z' })
  })

  it('clears the resume target when no chapter both sources still show is left', () => {
    const online = [summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })]
    const local = [summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })]
    const merged = mergeShelfBooks(online, local, {
      onlineChapters: [state('ch-b')],
      localChapters: [state('ch-c')],
      localRevisionIds: NO_REVISIONS,
      onlineIsFresh: false,
    })
    expect(merged[0]).toMatchObject({ lastChapterId: null, lastReadAt: null })
  })

  it('drops a merged book progress that points at a hidden chapter and resumes at the newest readable chapter', () => {
    const online = detail({
      ebook: summary({ lastChapterId: 'ch-a', lastReadAt: '2026-12-12T00:00:00.000Z' }),
      chapters: [
        chapter('ch-a', 1, { completionPct: 40, lastReadAt: '2026-12-12T00:00:00.000Z' }),
        chapter('ch-c', 3, { publishedRevisionId: null, completionPct: 10, lastReadAt: '2026-12-14T00:00:00.000Z' }),
      ],
      bookProgress: { ebookId: 'eb-1', chapterId: 'ch-b-hidden', pageId: null, blockId: null, readAt: '2026-12-15T00:00:00.000Z' },
    })
    const merged = mergeEbookDetail(online, null, null, NO_REVISIONS)
    expect(merged.ebook.lastChapterId).toBe('ch-a')
    expect(merged.ebook.lastReadAt).toBe('2026-12-12T00:00:00.000Z')
    expect(merged.ebook.downloadedOnDevice).toBe(false)
    expect(merged.bookProgress).toEqual({ ebookId: 'eb-1', chapterId: 'ch-a', pageId: null, blockId: null, readAt: '2026-12-12T00:00:00.000Z' })
  })

  it('aligns the detail book progress with the filtered resume chapter so the CTA opens A, not the first chapter C', () => {
    const online = detail({
      chapters: [chapter('ch-c', 1), chapter('ch-a', 2, { completionPct: 40, lastReadAt: '2026-12-14T00:00:00.000Z' })],
      bookProgress: { ebookId: 'eb-1', chapterId: 'ch-a', pageId: 'p-1', blockId: 'b-1', readAt: '2026-12-14T00:00:00.000Z' },
    })
    const local = detail({
      chapters: [chapter('ch-c', 1), chapter('ch-a', 2), chapter('ch-b', 3, { completionPct: 70, lastReadAt: '2026-12-16T00:00:00.000Z' })],
      bookProgress: { ebookId: 'eb-1', chapterId: 'ch-b', pageId: null, blockId: null, readAt: '2026-12-16T00:00:00.000Z' },
    })
    const merged = mergeEbookDetail(online, local, true, NO_REVISIONS)
    expect(merged.ebook.lastChapterId).toBe('ch-a')
    expect(merged.bookProgress).toEqual({ ebookId: 'eb-1', chapterId: 'ch-a', pageId: 'p-1', blockId: 'b-1', readAt: '2026-12-14T00:00:00.000Z' })
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-c', 'ch-a'])
  })

  it('SQLite removed final B: a stale online B is no resume target once the device has seen the book, while a new device stays online-first', () => {
    const onlineBook = summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })
    const localBook = summary({ lastChapterId: 'ch-b', lastReadAt: '2026-12-16T00:00:00.000Z' })
    const sources = { onlineChapters: [state('ch-b')], localChapters: [], localRevisionIds: NO_REVISIONS, onlineIsFresh: false }
    expect(mergeShelfBooks([onlineBook], [localBook], sources)[0]?.lastChapterId).toBeNull()
    expect(mergeShelfBooks([onlineBook], [], sources)[0]?.lastChapterId).toBe('ch-b')
    expect(mergeShelfBooks([onlineBook], [localBook], { ...sources, onlineIsFresh: true })[0]?.lastChapterId).toBe('ch-b')

    const bookProgress = { ebookId: 'eb-1', chapterId: 'ch-b', pageId: null, blockId: null, readAt: '2026-12-16T00:00:00.000Z' }
    const online = detail({ ebook: onlineBook, chapters: [chapter('ch-b', 1, { lastReadAt: '2026-12-16T00:00:00.000Z' })], bookProgress })
    const removed = mergeEbookDetail(online, detail({ ebook: localBook, chapters: [], bookProgress }), true, NO_REVISIONS, { onlineIsFresh: false })
    expect([removed.ebook.lastChapterId, removed.bookProgress, removed.chapters]).toEqual([null, null, []])
    expect(resolveDetailResume(removed)).toEqual({ chapterId: null, isResuming: false })
    const fresh = mergeEbookDetail(online, null, null, NO_REVISIONS)
    expect(resolveDetailResume(fresh)).toEqual({ chapterId: 'ch-b', isResuming: true })
  })

  it('B first only online, no A event: the start button opens A because chapters SQLite removed are not listed', () => {
    const online = detail({
      chapters: [chapter('ch-b', 1, { lastReadAt: '2026-12-16T00:00:00.000Z' }), chapter('ch-a', 2)],
      bookProgress: { ebookId: 'eb-1', chapterId: 'ch-b', pageId: null, blockId: null, readAt: '2026-12-16T00:00:00.000Z' },
    })
    const merged = mergeEbookDetail(online, detail({ chapters: [chapter('ch-a', 2)] }), true, NO_REVISIONS, { onlineIsFresh: false })
    expect(merged.chapters.map((item) => item.id)).toEqual(['ch-a'])
    expect([merged.ebook.lastChapterId, merged.bookProgress]).toEqual([null, null])
    expect(resolveDetailResume(merged)).toEqual({ chapterId: 'ch-a', isResuming: false })
  })
})

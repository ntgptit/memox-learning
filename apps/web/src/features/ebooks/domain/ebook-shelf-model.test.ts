import { describe, expect, it } from 'vitest'

import type { EbookSummary } from './ebook-models'
import {
  extractDistinctLevels,
  filterShelfBooks,
  groupBooksBySeries,
  isBookDownloaded,
  isBookDownloadIncomplete,
  pickContinueEbook,
  pickStageEbook,
} from './ebook-shelf-model'

function makeBook(over: Partial<EbookSummary>): EbookSummary {
  return {
    id: 'eb-1',
    seriesId: 'series-1',
    seriesTitle: 'Tiếng Hàn tổng hợp',
    slug: 'book-1',
    title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
    level: 'Sơ cấp 1',
    templateKey: 'korean-general/book-1',
    fidelityTier: 'crafted_page',
    sourceLanguageId: 5,
    coverMediaId: null,
    chapterCount: 15,
    inLibrary: false,
    downloadedOnDevice: false,
    lastChapterId: null,
    lastReadAt: null,
    completionPct: 0,
    ...over,
  }
}

describe('ebook-shelf-model', () => {
  it('picks the most recently read book with progress for Continue Reading Hero and returns null when none started', () => {
    const idle1 = makeBook({ id: 'eb-1' })
    const idle2 = makeBook({ id: 'eb-2', title: 'Sơ cấp 2' })
    expect(pickContinueEbook([idle1, idle2])).toBeNull()

    const older = makeBook({ id: 'eb-1', completionPct: 60, lastReadAt: '2026-12-10T10:00:00.000Z', lastChapterId: 'ch-1' })
    const newer = makeBook({ id: 'eb-2', completionPct: 20, lastReadAt: '2026-12-15T10:00:00.000Z', lastChapterId: 'ch-2' })
    expect(pickContinueEbook([older, newer])?.id).toBe('eb-2')

    const pctOnly = makeBook({ id: 'eb-3', completionPct: 15 })
    expect(pickContinueEbook([idle1, pctOnly])?.id).toBe('eb-3')
  })

  it('never picks a 0 % book without a resumable chapter, even when it has a newer read stamp (reset progress)', () => {
    const reset = makeBook({ id: 'eb-reset', completionPct: 0, lastChapterId: null, lastReadAt: '2026-12-16T10:00:00.000Z' })
    expect(pickContinueEbook([reset])).toBeNull()

    const started = makeBook({ id: 'eb-a', completionPct: 0, lastChapterId: 'ch-1', lastReadAt: '2026-12-10T10:00:00.000Z' })
    expect(pickContinueEbook([reset, started])?.id).toBe('eb-a')
  })

  it('counts a book as downloaded only when it is in the library and every published revision is on the device', () => {
    const synced = makeBook({ id: 'eb-1', inLibrary: true, downloadedOnDevice: true })
    const partial = makeBook({ id: 'eb-2', inLibrary: true, downloadedOnDevice: false })
    const removed = makeBook({ id: 'eb-3', inLibrary: false, downloadedOnDevice: true })

    expect([synced, partial, removed].map(isBookDownloaded)).toEqual([true, false, false])
    expect([synced, partial, removed].map(isBookDownloadIncomplete)).toEqual([false, true, false])
    expect(filterShelfBooks([synced, partial, removed], 'library', null).map((b) => b.id)).toEqual(['eb-1'])
  })

  it('extracts distinct non-empty levels in order and filters by library and level', () => {
    const b1 = makeBook({ id: 'eb-1', level: 'Sơ cấp 1', inLibrary: true, downloadedOnDevice: true })
    const b2 = makeBook({ id: 'eb-2', level: 'Sơ cấp 2', inLibrary: false })
    const b3 = makeBook({ id: 'eb-3', level: 'Sơ cấp 1', inLibrary: false })
    const b4 = makeBook({ id: 'eb-4', level: null, inLibrary: true, downloadedOnDevice: true })

    expect(extractDistinctLevels([b1, b2, b3, b4])).toEqual(['Sơ cấp 1', 'Sơ cấp 2'])
    expect(filterShelfBooks([b1, b2, b3, b4], 'library', null).map((b) => b.id)).toEqual(['eb-1', 'eb-4'])
    expect(filterShelfBooks([b1, b2, b3, b4], 'all', 'Sơ cấp 1').map((b) => b.id)).toEqual(['eb-1', 'eb-3'])
    expect(filterShelfBooks([b1, b2, b3, b4], 'library', 'Sơ cấp 2')).toEqual([])
  })

  it('groups books by series while preserving series metadata and order', () => {
    const b1 = makeBook({ id: 'eb-1', seriesId: 's1', seriesTitle: 'Tiếng Hàn tổng hợp' })
    const b2 = makeBook({ id: 'eb-2', seriesId: 's1', seriesTitle: 'Tiếng Hàn tổng hợp', title: 'Sơ cấp 2' })
    const b3 = makeBook({ id: 'eb-3', seriesId: 's2', seriesTitle: 'Ngữ pháp TOPIK', title: 'TOPIK I' })

    const groups = groupBooksBySeries([b1, b2, b3], [
      { id: 's1', slug: 'kg', title: 'Tiếng Hàn tổng hợp', description: 'Giáo trình tương tác', languageId: 5, coverMediaId: null, sortOrder: 1 },
    ])
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ seriesId: 's1', title: 'Tiếng Hàn tổng hợp', description: 'Giáo trình tương tác' })
    expect(groups[0]?.books.map((b) => b.id)).toEqual(['eb-1', 'eb-2'])
    expect(groups[1]?.books.map((b) => b.id)).toEqual(['eb-3'])
  })
})

describe('pickStageEbook', () => {
  const idle = makeBook({ id: 'eb-idle' })
  const downloaded = makeBook({ id: 'eb-down', inLibrary: true, downloadedOnDevice: true })
  const reading = makeBook({ id: 'eb-read', lastChapterId: 'ch-1', lastReadAt: '2026-12-20T00:00:00.000Z', completionPct: 20 })
  const withoutChapters = makeBook({ id: 'eb-none', chapterCount: 0 })

  it('keeps the book in progress ahead of every other book', () => {
    expect(pickStageEbook([idle, downloaded, reading])).toEqual({ kind: 'continue', book: reading })
  })

  it('invites the first downloaded book when nothing is in progress', () => {
    expect(pickStageEbook([idle, downloaded])).toEqual({ kind: 'start', book: downloaded })
  })

  it('invites the first book of the shelf when nothing is downloaded', () => {
    expect(pickStageEbook([withoutChapters, idle])).toEqual({ kind: 'start', book: idle })
  })

  it('does not invite a book that has no lesson yet', () => {
    expect(pickStageEbook([withoutChapters, makeBook({ id: 'eb-down-none', chapterCount: 0, inLibrary: true, downloadedOnDevice: true })])).toBeNull()
    expect(pickStageEbook([])).toBeNull()
  })
})

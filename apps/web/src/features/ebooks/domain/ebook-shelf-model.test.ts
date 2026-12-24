import { describe, expect, it } from 'vitest'

import type { EbookSummary } from './ebook-models'
import {
  groupBooksBySeries,
  isBookDownloaded,
  isBookDownloadIncomplete,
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
  it('counts a book as downloaded only when it is in the library and every published revision is on the device', () => {
    const synced = makeBook({ id: 'eb-1', inLibrary: true, downloadedOnDevice: true })
    const partial = makeBook({ id: 'eb-2', inLibrary: true, downloadedOnDevice: false })
    const removed = makeBook({ id: 'eb-3', inLibrary: false, downloadedOnDevice: true })

    expect([synced, partial, removed].map(isBookDownloaded)).toEqual([true, false, false])
    expect([synced, partial, removed].map(isBookDownloadIncomplete)).toEqual([false, true, false])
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

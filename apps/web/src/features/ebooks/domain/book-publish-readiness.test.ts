import { describe, expect, it } from 'vitest'

import { bookPublishReadiness, bookPublishRefusal } from './book-publish-readiness'

type Input = Parameters<typeof bookPublishReadiness>[0]

const READY: Input = {
  series: { status: 'published' },
  chapters: [{ chapterNumber: 1, status: 'published', publishedRevisionId: 'rev-1' }],
  translations: [{ languageId: 2, status: 'published' }],
  audioTracks: [{ mediaAssetId: 'm-1', status: 'published' }],
}

describe('bookPublishReadiness', () => {
  it('lets a complete book through with nothing to warn about', () => {
    expect(bookPublishReadiness(READY)).toEqual({
      canPublish: true,
      publishedChapters: 1,
      totalChapters: 1,
      unpublishedChapterNumbers: [],
      publishedLanguageIds: [2],
      totalAudio: 1,
      missingAudio: 0,
      seriesPublished: true,
    })
  })

  it('blocks a book with no published chapter', () => {
    expect(bookPublishReadiness({ ...READY, chapters: [] }).canPublish).toBe(false)
    expect(bookPublishReadiness({ ...READY, chapters: [{ chapterNumber: 1, status: 'draft', publishedRevisionId: null }] }).canPublish).toBe(false)
  })

  it('does not count an archived chapter that still has a revision', () => {
    const readiness = bookPublishReadiness({ ...READY, chapters: [{ chapterNumber: 4, status: 'archived', publishedRevisionId: 'rev-4' }] })
    expect(readiness.canPublish).toBe(false)
    expect(readiness.unpublishedChapterNumbers).toEqual([4])
  })

  it('blocks a book with no published translation language', () => {
    expect(bookPublishReadiness({ ...READY, translations: [{ languageId: 2, status: 'draft' }] }).canPublish).toBe(false)
  })

  it('only warns about missing chapters, missing audio, and a draft series', () => {
    const readiness = bookPublishReadiness({
      ...READY,
      series: { status: 'draft' },
      chapters: [...READY.chapters, { chapterNumber: 2, status: 'draft', publishedRevisionId: null }],
      audioTracks: [...READY.audioTracks, { mediaAssetId: null, status: 'pending' }],
    })
    expect(readiness).toMatchObject({ canPublish: true, unpublishedChapterNumbers: [2], missingAudio: 1, totalAudio: 2, seriesPublished: false })
  })
})

describe('bookPublishRefusal', () => {
  it('reads the reason the server names in the hint', () => {
    expect(bookPublishRefusal({ code: '23514', hint: 'ebook_without_published_chapter' })).toBe('ebook_without_published_chapter')
    expect(bookPublishRefusal({ code: '23514', hint: 'ebook_without_published_language' })).toBe('ebook_without_published_language')
    expect(bookPublishRefusal({ code: '23514', hint: 'ebook_cover_not_published' })).toBe('ebook_cover_not_published')
  })

  it('leaves every other error alone', () => {
    expect(bookPublishRefusal({ code: '23514', hint: 'translation_source_missing' })).toBeNull()
    expect(bookPublishRefusal({ code: '42501', hint: 'ebook_without_published_chapter' })).toBeNull()
    expect(bookPublishRefusal(new Error('offline'))).toBeNull()
    expect(bookPublishRefusal(null)).toBeNull()
  })
})

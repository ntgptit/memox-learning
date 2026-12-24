import type { AdminAudioTrackRow, AdminEbookChapterRow, AdminEbookSeriesRow, AdminEbookTranslationRow } from './ebook-admin-models'

export interface BookPublishReadiness {
  canPublish: boolean
  publishedChapters: number
  totalChapters: number
  unpublishedChapterNumbers: number[]
  publishedLanguageIds: number[]
  totalAudio: number
  missingAudio: number
  seriesPublished: boolean
}

export function bookPublishReadiness(input: {
  series: Pick<AdminEbookSeriesRow, 'status'> | null
  chapters: ReadonlyArray<Pick<AdminEbookChapterRow, 'chapterNumber' | 'status' | 'publishedRevisionId'>>
  translations: ReadonlyArray<Pick<AdminEbookTranslationRow, 'languageId' | 'status'>>
  audioTracks: ReadonlyArray<Pick<AdminAudioTrackRow, 'mediaAssetId' | 'status'>>
}): BookPublishReadiness {
  const unpublished = input.chapters.filter((chapter) => chapter.status !== 'published' || chapter.publishedRevisionId === null)
  const publishedChapters = input.chapters.length - unpublished.length
  const publishedLanguageIds = input.translations.filter((row) => row.status === 'published').map((row) => row.languageId)
  return {
    canPublish: publishedChapters > 0 && publishedLanguageIds.length > 0,
    publishedChapters,
    totalChapters: input.chapters.length,
    unpublishedChapterNumbers: unpublished.map((chapter) => chapter.chapterNumber),
    publishedLanguageIds,
    totalAudio: input.audioTracks.length,
    missingAudio: input.audioTracks.filter((track) => track.mediaAssetId === null || track.status !== 'published').length,
    seriesPublished: input.series?.status === 'published',
  }
}

const REFUSALS = ['ebook_without_published_chapter', 'ebook_without_published_language', 'ebook_cover_not_published'] as const

export type BookPublishRefusal = (typeof REFUSALS)[number]

export function bookPublishRefusal(error: unknown): BookPublishRefusal | null {
  if (error === null || typeof error !== 'object') return null
  const { code, hint } = error as { code?: unknown; hint?: unknown }
  if (code !== '23514') return null
  return REFUSALS.find((reason) => reason === hint) ?? null
}

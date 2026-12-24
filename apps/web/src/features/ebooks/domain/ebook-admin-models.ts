export type AdminEbookStatus = 'draft' | 'published' | 'archived'
export type AdminEbookAccessMode = 'public_authenticated' | 'class_assigned' | 'paid'
export type AdminEbookFidelityTier = 'crafted' | 'reading' | 'sheet'
export type AdminMediaAssetStatus = 'draft' | 'published' | 'missing'

export interface AdminLanguageOption {
  id: number
  code?: string
  name: string
}

export interface AdminEbookSeriesRow {
  id: string
  slug: string
  title: string
  description: string
  languageId: number
  coverMediaId: string | null
  status: AdminEbookStatus
  sortOrder: number
  updatedAt: string
}

export interface AdminEbookRow {
  id: string
  seriesId: string
  slug: string
  title: string
  level: string
  templateKey: string
  fidelityTier: AdminEbookFidelityTier
  sourceLanguageId: number
  coverMediaId: string | null
  accessMode: AdminEbookAccessMode
  status: AdminEbookStatus
  updatedAt: string
}

export interface AdminEbookTranslationRow {
  ebookId: string
  languageId: number
  status: AdminEbookStatus
  position: number
}

export interface AdminEbookChapterRow {
  id: string
  ebookId: string
  chapterNumber: number
  title: string
  pageLabelRange: string
  status: AdminEbookStatus
  publishedRevisionId: string | null
  publishedRevisionNumber: number | null
  updatedAt: string
}

export interface AdminChapterDraftRow {
  chapterId: string
  schemaVersion: number
  minTemplateVersion: string
  documentJson: unknown
  draftTranslationsJson: Record<string, Record<string, string>>
  mediaAssetIds: string[]
  candidateHash: string
  updatedAt: string
}

export interface AdminChapterRevisionRow {
  id: string
  chapterId: string
  revisionNumber: number
  templateKey: string
  schemaVersion: number
  minTemplateVersion: string
  documentJson: unknown
  mediaAssetIds: string[]
  contentHash: string
  publishedAt: string
}

export interface AdminAudioTrackRow {
  id: string
  ebookId: string
  chapterId: string | null
  trackKey: string
  label: string
  mediaAssetId: string | null
  durationMs: number | null
  status: 'pending' | 'published'
  updatedAt: string
}

export interface AdminEbooksCatalogueData {
  series: AdminEbookSeriesRow[]
  books: AdminEbookRow[]
  languages: AdminLanguageOption[]
}

export interface AdminEbookDetailData {
  book: AdminEbookRow | null
  series: AdminEbookSeriesRow | null
  allSeries: AdminEbookSeriesRow[]
  translations: AdminEbookTranslationRow[]
  chapters: AdminEbookChapterRow[]
  audioTracks: AdminAudioTrackRow[]
  languages: AdminLanguageOption[]
}

export interface AdminChapterStudioData {
  book: AdminEbookRow | null
  chapter: AdminEbookChapterRow | null
  draft: AdminChapterDraftRow | null
  publishedRevision: AdminChapterRevisionRow | null
  revisionDocuments: unknown[]
  publishedTranslationsByLangId: Record<number, Record<string, string>>
  translations: AdminEbookTranslationRow[]
  languages: AdminLanguageOption[]
}

export interface AdminAudioManagerData {
  book: AdminEbookRow | null
  chapters: AdminEbookChapterRow[]
  tracks: AdminAudioTrackRow[]
}

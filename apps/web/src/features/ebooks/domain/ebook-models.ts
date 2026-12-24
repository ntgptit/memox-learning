export interface EbookSeriesSummary {
  id: string
  slug: string
  title: string
  description: string | null
  languageId: number
  coverMediaId: string | null
  sortOrder: number
}

export interface EbookSummary {
  id: string
  seriesId: string
  seriesTitle: string
  slug: string
  title: string
  level: string | null
  templateKey: string
  fidelityTier: string
  sourceLanguageId: number
  coverMediaId: string | null
  chapterCount: number
  inLibrary: boolean
  downloadedOnDevice: boolean
  lastChapterId: string | null
  lastReadAt: string | null
  completionPct: number
  exerciseChecked?: number
  exerciseTotal?: number
}

export interface EbookTranslationLanguage {
  languageId: number
  code: string
  name: string
  position: number
}

export interface EbookChapterSummary {
  id: string
  ebookId: string
  chapterNumber: number
  title: string
  titleTranslations?: Readonly<Record<string, string>>
  titleLang?: string
  pageLabelRange: string | null
  publishedRevisionId: string | null
  estimatedSizeBytes: number | null
  completionPct: number
  exerciseChecked?: number
  exerciseTotal?: number
  lastReadAt: string | null
}

export interface EbookChapterState {
  id: string
  ebookId: string
  publishedRevisionId: string | null
  completionPct: number
  exerciseChecked?: number
  exerciseTotal?: number
}

export interface EbookBookProgress {
  ebookId: string
  chapterId: string | null
  pageId: string | null
  blockId: string | null
  readAt: string | null
}

export interface EbookChapterProgress {
  chapterId: string
  revisionId: string | null
  pageId: string | null
  blockId: string | null
  charOffset: number
  blockPosition: number | null
  completionPct: number
  readAt: string | null
}

export interface EbookAudioTrack {
  id: string
  ebookId: string
  chapterId: string | null
  trackKey: string
  label: string | null
  mediaAssetId: string | null
  durationMs: number | null
  status: string
}

export interface EbookChapterRevision {
  id: string
  chapterId: string
  ebookId: string
  revisionNumber: number
  templateKey: string
  schemaVersion: number
  minTemplateVersion: string | null
  documentJson: string
  mediaAssetIdsJson: string | null
}

export interface EbookDetailData {
  ebook: EbookSummary
  seriesDescription: string | null
  chapters: EbookChapterSummary[]
  translationLanguages: EbookTranslationLanguage[]
  bookProgress: EbookBookProgress | null
}

export interface EbookChapterBundle {
  ebook: EbookSummary
  chapters: EbookChapterSummary[]
  chapter: EbookChapterSummary
  revision: EbookChapterRevision | null
  translationLanguages: EbookTranslationLanguage[]
  translationsByLanguageId: Readonly<Record<number, Readonly<Record<string, string>>>>
  audioTracks: EbookAudioTrack[]
  chapterProgress: EbookChapterProgress | null
}

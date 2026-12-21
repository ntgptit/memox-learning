export type TextDirection = 'ltr' | 'rtl'
export type LanguageKind = 'language' | 'topic' | 'pseudo'
export type EntryKind = 'partOfSpeech' | 'gender'

export interface CatalogueLanguage {
  id: number
  code: string
  name: string
  nativeName: string
  iso6391: string | null
  iso6393: string | null
  locale: string | null
  textDirection: TextDirection
  kind: LanguageKind
  sortGroup: number
  importance: number
  isActive: boolean
  genderIds: number[]
  genderUsage: Readonly<Record<number, number>>
  usage: number
}

export interface CatalogueEntry {
  id: number
  code: string
  abbreviation: string
  labelVi: string
  labelEn: string
  isActive: boolean
  usage: number
}

export type MediaKind = 'image' | 'audio' | 'video' | 'document'
export type SniffFormat = 'mp3' | 'wav' | 'ogg' | 'mp4' | 'webm' | 'png' | 'jpeg' | 'webp' | 'pdf'

export interface CatalogueStudyGame {
  id: number
  code: string
  sortOrder: number
  usage: number
}

export interface CatalogueMediaRule {
  mimeType: string
  kind: MediaKind
  extension: string
  maxBytes: number
  sniffFormat: SniffFormat
  usage: number
}

export interface MediaRuleInput {
  mimeType: string
  kind: MediaKind
  extension: string
  maxBytes: number
  sniffFormat: SniffFormat
}

export interface Catalogue {
  languages: CatalogueLanguage[]
  partsOfSpeech: CatalogueEntry[]
  genders: CatalogueEntry[]
  studyGames: CatalogueStudyGame[]
  mediaRules: CatalogueMediaRule[]
}

export interface LanguageInput {
  id: number | null
  code: string
  name: string
  nativeName: string
  iso6391: string | null
  iso6393: string | null
  locale: string | null
  textDirection: TextDirection
  kind: LanguageKind
  sortGroup: number
  importance: number
  isActive: boolean
}

export interface EntryInput {
  id: number | null
  code: string
  abbreviation: string
  labelVi: string
  labelEn: string
  isActive: boolean
}

export const CATALOGUE_TABS = ['languages', 'parts-of-speech', 'genders', 'games', 'media'] as const
export type CatalogueTab = (typeof CATALOGUE_TABS)[number]

export function catalogueTabOf(raw: unknown): CatalogueTab {
  return CATALOGUE_TABS.find((tab) => tab === raw) ?? 'languages'
}

export type EntryTab = 'parts-of-speech' | 'genders'

export const ENTRY_KIND_OF_TAB: Readonly<Record<EntryTab, EntryKind>> = { 'parts-of-speech': 'partOfSpeech', genders: 'gender' }

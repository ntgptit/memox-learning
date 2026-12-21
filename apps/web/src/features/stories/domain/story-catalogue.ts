import { isIllustrationKey } from '@/shared/lib/illustration-key'

export interface StoryCatalogueRow {
  id: string
  title: string
  description: string
  cover_asset_id: string | null
  illustration_key: number | null
  text_language_id: number
  level_tag_id: string | null
  is_learnable: number
  is_completed: number
  first_published_at: string | null
  updated_at: string | null
  chapter_count: number
  tag_ids: string | null
  in_library: number
  like_count: number | null
}

export interface StorySummary {
  id: string
  title: string
  description: string
  coverAssetId: string | null
  illustrationKey: number | null
  textLanguageId: number
  levelTagId: string | null
  tagIds: string[]
  isLearnable: boolean
  isCompleted: boolean
  firstPublishedAt: string | null
  chapterCount: number
  inLibrary: boolean
  likeCount: number
}

export interface CatalogueFilter {
  query: string
  languageId: number | null
  levelTagId: string | null
  tagId: string | null
  learnableOnly: boolean
}

export const NO_FILTER: CatalogueFilter = { query: '', languageId: null, levelTagId: null, tagId: null, learnableOnly: false }

function parseIds(value: string | null): string[] {
  if (value === null) return []
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed) ? (parsed as unknown[]).filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function toStorySummary(row: StoryCatalogueRow): StorySummary {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    coverAssetId: row.cover_asset_id,
    illustrationKey: isIllustrationKey(row.illustration_key) ? row.illustration_key : null,
    textLanguageId: row.text_language_id,
    levelTagId: row.level_tag_id,
    tagIds: parseIds(row.tag_ids),
    isLearnable: row.is_learnable === 1,
    isCompleted: row.is_completed === 1,
    firstPublishedAt: row.first_published_at,
    chapterCount: row.chapter_count,
    inLibrary: row.in_library === 1,
    likeCount: Number(row.like_count ?? 0),
  }
}

export function foldForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

export function filterCatalogue(stories: readonly StorySummary[], filter: CatalogueFilter): StorySummary[] {
  const query = foldForSearch(filter.query.trim())
  return stories.filter((story) => {
    if (filter.languageId !== null && story.textLanguageId !== filter.languageId) return false
    if (filter.levelTagId !== null && story.levelTagId !== filter.levelTagId) return false
    if (filter.tagId !== null && !story.tagIds.includes(filter.tagId)) return false
    if (filter.learnableOnly && !story.isLearnable) return false
    if (query === '') return true
    return foldForSearch(story.title).includes(query) || foldForSearch(story.description).includes(query)
  })
}

import { NO_FILTER, type CatalogueFilter } from './story-catalogue'

export interface CatalogueSearch {
  tab?: 'library'
  q?: string
  lang?: number
  level?: string
  tag?: string
  learnable?: true
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value : undefined)

export function parseCatalogueSearch(search: Record<string, unknown>): CatalogueSearch {
  const result: CatalogueSearch = {}
  if (search.tab === 'library') result.tab = 'library'
  const q = text(search.q)
  if (q !== undefined) result.q = q
  const lang = typeof search.lang === 'number' ? search.lang : Number(text(search.lang) ?? Number.NaN)
  if (Number.isInteger(lang) && lang > 0) result.lang = lang
  const level = text(search.level)
  if (level !== undefined) result.level = level
  const tag = text(search.tag)
  if (tag !== undefined) result.tag = tag
  if (search.learnable === true || search.learnable === 'true') result.learnable = true
  return result
}

export function filterOfSearch(search: CatalogueSearch): CatalogueFilter {
  return {
    ...NO_FILTER,
    query: search.q ?? '',
    languageId: search.lang ?? null,
    levelTagId: search.level ?? null,
    tagId: search.tag ?? null,
    learnableOnly: search.learnable === true,
  }
}

export function searchOf(tab: 'all' | 'library', filter: CatalogueFilter): CatalogueSearch {
  const result: CatalogueSearch = {}
  if (tab === 'library') result.tab = 'library'
  if (filter.query !== '') result.q = filter.query
  if (filter.languageId !== null) result.lang = filter.languageId
  if (filter.levelTagId !== null) result.level = filter.levelTagId
  if (filter.tagId !== null) result.tag = filter.tagId
  if (filter.learnableOnly) result.learnable = true
  return result
}

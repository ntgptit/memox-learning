export type ReadKind = 'book' | 'story'

export interface ReadSearch {
  tab?: 'library'
  kind?: ReadKind
  level?: string
  q?: string
  lang?: number
  tag?: string
  learnable?: true
}

export interface ReadStoryFilter {
  query: string
  languageId: number | null
  tagId: string | null
  learnableOnly: boolean
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value : undefined)

export function parseReadSearch(search: Record<string, unknown>): ReadSearch {
  const result: ReadSearch = {}
  if (search.tab === 'library') result.tab = 'library'
  if (search.kind === 'book' || search.kind === 'story') result.kind = search.kind
  const level = text(search.level)
  if (level !== undefined) result.level = level
  const q = text(search.q)
  if (q !== undefined) result.q = q
  const lang = typeof search.lang === 'number' ? search.lang : Number(text(search.lang) ?? Number.NaN)
  if (Number.isInteger(lang) && lang > 0) result.lang = lang
  const tag = text(search.tag)
  if (tag !== undefined) result.tag = tag
  if (search.learnable === true || search.learnable === 'true') result.learnable = true
  return result
}

export function storyFilterOf(search: ReadSearch): ReadStoryFilter {
  const applies = search.kind === 'story'
  return {
    query: applies ? (search.q ?? '') : '',
    languageId: applies ? (search.lang ?? null) : null,
    tagId: applies ? (search.tag ?? null) : null,
    learnableOnly: applies && search.learnable === true,
  }
}

export function countStoryFilters(filter: ReadStoryFilter): number {
  return [filter.tagId !== null, filter.languageId !== null, filter.learnableOnly, filter.query !== ''].filter(Boolean).length
}

function placeIn({ tab, level }: ReadSearch): ReadSearch {
  return { ...(tab === undefined ? {} : { tab }), ...(level === undefined ? {} : { level }) }
}

export function withKind(search: ReadSearch, kind: ReadKind | null): ReadSearch {
  return kind === null ? placeIn(search) : { ...placeIn(search), kind }
}

export function withLevel({ level: _level, ...rest }: ReadSearch, level: string | null): ReadSearch {
  return level === null ? rest : { ...rest, level }
}

export function withTab({ tab: _tab, ...rest }: ReadSearch, tab: 'discover' | 'library'): ReadSearch {
  return tab === 'discover' ? rest : { ...rest, tab }
}

export function withStoryFilter(search: ReadSearch, filter: ReadStoryFilter): ReadSearch {
  const result = withKind(search, 'story')
  if (filter.query !== '') result.q = filter.query
  if (filter.languageId !== null) result.lang = filter.languageId
  if (filter.tagId !== null) result.tag = filter.tagId
  if (filter.learnableOnly) result.learnable = true
  return result
}

export function withoutFilters(search: ReadSearch): ReadSearch {
  return search.tab === undefined ? {} : { tab: search.tab }
}

export type License = 'self_authored' | 'licensed' | 'unknown'

export type TagKind = 'exam' | 'level' | 'topic' | 'skill'

export interface TagDraft {
  id: string | null
  kind: TagKind
  slug: string
  name: string
  sortOrder: number
}

export interface SourceDraft {
  id: string | null
  name: string
  author: string
  url: string
  license: License
  licenseNote: string
}

export const TAG_KINDS = ['exam', 'level', 'topic', 'skill'] as const
export const LICENSES: readonly License[] = ['self_authored', 'licensed', 'unknown']

export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export type TagProblem = 'name' | 'slug'
export type SourceProblem = 'name' | 'url' | 'licenseNote'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function tagProblems(draft: TagDraft): TagProblem[] {
  const problems: TagProblem[] = []
  if (draft.name.trim() === '' || draft.name.trim().length > 80) problems.push('name')
  if (!SLUG.test(draft.slug) || draft.slug.length > 48) problems.push('slug')
  return problems
}

export function sourceProblems(draft: SourceDraft): SourceProblem[] {
  const problems: SourceProblem[] = []
  if (draft.name.trim() === '' || draft.name.trim().length > 120) problems.push('name')
  if (draft.url.trim() !== '' && !/^https?:\/\//.test(draft.url.trim())) problems.push('url')
  if (draft.license === 'licensed' && draft.licenseNote.trim() === '') problems.push('licenseNote')
  return problems
}

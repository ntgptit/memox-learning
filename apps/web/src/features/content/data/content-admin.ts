import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import type { License, TagKind, TagDraft, SourceDraft } from '../domain/content-draft'

export interface ContentTag {
  id: string
  kind: TagKind
  slug: string
  name: string
  sortOrder: number
  archived: boolean
}

export interface ContentSource {
  id: string
  name: string
  author: string | null
  url: string | null
  license: License
  licenseNote: string | null
  archived: boolean
}

interface TagRecord {
  id: string
  kind: TagKind
  slug: string
  name: string
  sort_order: number
  archived_at: string | null
}

interface SourceRecord {
  id: string
  name: string
  author: string | null
  url: string | null
  license: License
  license_note: string | null
  archived_at: string | null
}

export async function listTags(client: SupabaseClient): Promise<ContentTag[]> {
  const { data, error } = await client.rpc('fc_content_list_content_tags', { p_kind: null, p_include_archived: true })
  if (error) throw error
  return (data as TagRecord[]).map((record) => ({
    id: record.id,
    kind: record.kind,
    slug: record.slug,
    name: record.name,
    sortOrder: record.sort_order,
    archived: record.archived_at !== null,
  }))
}

interface TagPageRecord {
  id: string
  kind: TagKind
  slug: string
  name: string
  sort_order: number
  archived: boolean
  total: number | string
}

interface SourcePageRecord {
  id: string
  name: string
  author: string | null
  url: string | null
  license: License
  license_note: string | null
  archived: boolean
  total: number | string
}

export function listTagsPage(client: SupabaseClient, state: TableState): Promise<TablePage<ContentTag>> {
  const fetchRows = async (offset: number, limit: number): Promise<TagPageRecord[]> => {
    const { data, error } = await client.rpc('fc_content_list_content_tags_page', {
      p_search: state.search === '' ? null : state.search,
      p_kind: state.filters.kind ?? null,
      p_state: state.filters.state ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as TagPageRecord[]
  }
  return readTablePage(fetchRows, state, (record): ContentTag => ({ id: record.id, kind: record.kind, slug: record.slug, name: record.name, sortOrder: record.sort_order, archived: record.archived }), (record) => record.total)
}

export function listSourcesPage(client: SupabaseClient, state: TableState): Promise<TablePage<ContentSource>> {
  const fetchRows = async (offset: number, limit: number): Promise<SourcePageRecord[]> => {
    const { data, error } = await client.rpc('fc_content_list_content_sources_page', {
      p_search: state.search === '' ? null : state.search,
      p_license: state.filters.license ?? null,
      p_state: state.filters.state ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as SourcePageRecord[]
  }
  return readTablePage(
    fetchRows,
    state,
    (record): ContentSource => ({ id: record.id, name: record.name, author: record.author, url: record.url, license: record.license, licenseNote: record.license_note, archived: record.archived }),
    (record) => record.total,
  )
}

export async function saveTag(client: SupabaseClient, draft: TagDraft): Promise<void> {
  const { error } = await client.rpc('fc_content_save_content_tag', { p_id: draft.id, p_kind: draft.kind, p_slug: draft.slug, p_name: draft.name, p_sort_order: draft.sortOrder })
  if (error) throw error
}

export async function archiveTag(client: SupabaseClient, id: string, archived: boolean): Promise<void> {
  const { error } = await client.rpc('fc_content_archive_content_tag', { p_id: id, p_archived: archived })
  if (error) throw error
}

export async function listSources(client: SupabaseClient): Promise<ContentSource[]> {
  const { data, error } = await client.rpc('fc_content_list_content_sources', { p_include_archived: true })
  if (error) throw error
  return (data as SourceRecord[]).map((record) => ({
    id: record.id,
    name: record.name,
    author: record.author,
    url: record.url,
    license: record.license,
    licenseNote: record.license_note,
    archived: record.archived_at !== null,
  }))
}

export async function saveSource(client: SupabaseClient, draft: SourceDraft): Promise<void> {
  const { error } = await client.rpc('fc_content_save_content_source', {
    p_id: draft.id,
    p_name: draft.name,
    p_author: draft.author,
    p_url: draft.url,
    p_license: draft.license,
    p_license_note: draft.licenseNote,
  })
  if (error) throw error
}

export async function archiveSource(client: SupabaseClient, id: string, archived: boolean): Promise<void> {
  const { error } = await client.rpc('fc_content_archive_content_source', { p_id: id, p_archived: archived })
  if (error) throw error
}

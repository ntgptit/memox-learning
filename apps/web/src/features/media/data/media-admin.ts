import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import { parseEntityFilter, type MediaAssetUsage, type MediaContextEntity, type MediaEntityType, type MediaModule, type MediaUploadContext } from '../domain/media-context'
import type { MediaKind, MediaRule } from '../domain/media-rules'

export interface MediaAsset {
  id: string
  objectPath: string
  kind: MediaKind
  mimeType: string
  sizeBytes: number
  originalName: string
  published: boolean
  createdAt: string
  module: MediaModule | null
  contextEntityType: MediaEntityType | null
  contextEntityId: string | null
  contextEntityLabel: string | null
  usageCount: number
  publishedUsageCount: number
}

interface MediaRecord {
  id: string
  object_path: string
  kind: MediaKind
  mime_type: string
  size_bytes: number | string
  original_name: string
  status: 'draft' | 'published'
  created_at: string
  module?: MediaModule | null
  context_entity_type?: MediaEntityType | null
  context_entity_id?: string | null
  context_entity_label?: string | null
  usage_count?: number | string | null
  published_usage_count?: number | string | null
}

interface MediaPageRecord extends MediaRecord {
  total: number | string
}

interface RuleRecord {
  mime_type: string
  kind: MediaKind
  extension: string
  max_bytes: number | string
}

interface ContextEntityRecord {
  module: MediaModule
  entity_type: MediaEntityType
  entity_id: string
  label: string
  sublabel: string | null
  media_count: number | string
}

interface AssetUsageRecord {
  module: MediaModule
  entity_type: MediaEntityType | 'question_group'
  entity_id: string
  entity_label: string
  role: string
  usage_state: 'draft' | 'published' | 'historical'
}

export interface BatchPublishItemResult {
  id: string
  status: 'published' | 'already_published' | 'failed'
  url?: string
  errorCode?: string
  errorMessage?: string
}

export interface BatchPublishResult {
  results: BatchPublishItemResult[]
  summary: { total: number; published: number; alreadyPublished: number; failed: number; rolledBack: number }
}

export class MediaRequestError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'MediaRequestError'
    this.code = code
  }
}

function mapMediaAsset(record: MediaRecord): MediaAsset {
  return {
    id: record.id,
    objectPath: record.object_path,
    kind: record.kind,
    mimeType: record.mime_type,
    sizeBytes: Number(record.size_bytes),
    originalName: record.original_name,
    published: record.status === 'published',
    createdAt: record.created_at,
    module: record.module ?? null,
    contextEntityType: record.context_entity_type ?? null,
    contextEntityId: record.context_entity_id ?? null,
    contextEntityLabel: record.context_entity_label ?? null,
    usageCount: Number(record.usage_count ?? 0),
    publishedUsageCount: Number(record.published_usage_count ?? 0),
  }
}

export async function listMedia(client: SupabaseClient): Promise<MediaAsset[]> {
  const { data, error } = await client.rpc('fc_media_list_media')
  if (error) throw error
  return (data as MediaRecord[]).map(mapMediaAsset)
}

export function listMediaPage(client: SupabaseClient, state: TableState): Promise<TablePage<MediaAsset>> {
  const parsedEntity = parseEntityFilter(state.filters.entity)
  const fetchRows = async (offset: number, limit: number): Promise<MediaPageRecord[]> => {
    const { data, error } = await client.rpc('fc_media_list_media_page', {
      p_search: state.search === '' ? null : state.search,
      p_kind: state.filters.kind ?? null,
      p_state: state.filters.state ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
      ...(state.filters.module === undefined ? {} : { p_module: state.filters.module }),
      ...(parsedEntity === null ? {} : { p_entity_type: parsedEntity.entityType, p_entity_id: parsedEntity.entityId }),
      ...(state.filters.usage === undefined ? {} : { p_usage: state.filters.usage }),
    })
    if (error) throw error
    return data as MediaPageRecord[]
  }
  return readTablePage(fetchRows, state, mapMediaAsset, (record) => record.total)
}

export async function listMediaRules(client: SupabaseClient): Promise<MediaRule[]> {
  const { data, error } = await client.rpc('fc_media_get_media_rules')
  if (error) throw error
  return (data as RuleRecord[]).map((record) => ({ mimeType: record.mime_type, kind: record.kind, extension: record.extension, maxBytes: Number(record.max_bytes) }))
}

export async function listMediaContextEntities(client: SupabaseClient, module?: MediaModule | null, search?: string): Promise<MediaContextEntity[]> {
  const { data, error } = await client.rpc('fc_media_list_context_entities', {
    p_module: module ?? null,
    p_search: search === undefined || search === '' ? null : search,
  })
  if (error) throw error
  return (data as ContextEntityRecord[]).map((record) => ({
    module: record.module,
    entityType: record.entity_type,
    entityId: record.entity_id,
    label: record.label,
    sublabel: record.sublabel,
    mediaCount: Number(record.media_count),
  }))
}

export async function getMediaAssetUsages(client: SupabaseClient, id: string): Promise<MediaAssetUsage[]> {
  const { data, error } = await client.rpc('fc_media_get_asset_usages', { p_id: id })
  if (error) throw error
  return (data as AssetUsageRecord[]).map((record) => ({
    module: record.module,
    entityType: record.entity_type,
    entityId: record.entity_id,
    entityLabel: record.entity_label,
    role: record.role,
    usageState: record.usage_state,
  }))
}

export async function updateMediaAssetContext(client: SupabaseClient, id: string, context: MediaUploadContext | null): Promise<void> {
  const { error } = await client.rpc('fc_media_update_asset_context', {
    p_id: id,
    p_module: context?.module ?? null,
    p_entity_type: context?.entityType ?? null,
    p_entity_id: context?.entityId ?? null,
  })
  if (error) throw error
}

interface FunctionFailure {
  error?: { code?: string; message?: string; sqlstate?: string | null }
}

async function failureOf(error: unknown): Promise<MediaRequestError> {
  const context = typeof error === 'object' && error !== null && 'context' in error ? (error as { context: unknown }).context : null
  if (context instanceof Response) {
    const body = (await context.json().catch(() => ({}))) as FunctionFailure
    const detail = body.error
    if (detail !== undefined) return new MediaRequestError(detail.sqlstate ?? detail.code ?? 'internal', detail.message ?? 'The request failed.')
  }
  return new MediaRequestError('unreachable', 'The media service could not be reached.')
}

async function callMedia<T>(client: SupabaseClient, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.functions.invoke('media', { body })
  if (error) throw await failureOf(error)
  return data as T
}

interface UploadGrant {
  uploadId: string
  upload: { url: string; headers: Record<string, string> }
}

export interface PutProgress {
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

export interface UploadOptions extends PutProgress {
  putFile?: (url: string, headers: Record<string, string>, file: File, progress: PutProgress) => Promise<{ ok: boolean }>
  completeAttempts?: number
  pauseMs?: number
  space?: 'personal' | 'avatar'
  context?: MediaUploadContext
}

export const UPLOAD_ABORTED = 'aborted'

const aborted = () => new MediaRequestError(UPLOAD_ABORTED, 'The upload was cancelled.')

type Xhr = Pick<XMLHttpRequest, 'open' | 'setRequestHeader' | 'send' | 'abort' | 'status' | 'onload' | 'onerror' | 'onabort'> & { upload: Pick<XMLHttpRequestUpload, 'onprogress'> }

export function putWithProgress(url: string, headers: Record<string, string>, file: File, { onProgress, signal }: PutProgress = {}, createXhr: () => Xhr = () => new XMLHttpRequest()): Promise<{ ok: boolean }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(aborted())
    const xhr = createXhr()
    xhr.open('PUT', url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    xhr.upload.onprogress = (event) => event.lengthComputable && event.total > 0 && onProgress?.(event.loaded / event.total)
    const cancel = () => xhr.abort()
    signal?.addEventListener('abort', cancel, { once: true })
    const settle = () => signal?.removeEventListener('abort', cancel)
    xhr.onload = () => {
      settle()
      resolve({ ok: xhr.status >= 200 && xhr.status < 300 })
    }
    xhr.onerror = () => {
      settle()
      reject(new TypeError('The upload to storage failed.'))
    }
    xhr.onabort = () => {
      settle()
      reject(aborted())
    }
    xhr.send(file)
  })
}

const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export async function uploadMedia(client: SupabaseClient, file: File, name: string, options: UploadOptions = {}): Promise<string> {
  const { signal, onProgress, context } = options
  const contextBody =
    options.space === undefined && context !== undefined
      ? {
          module: context.module,
          ...(context.entityType === undefined || context.entityId === undefined ? {} : { entityType: context.entityType, entityId: context.entityId }),
        }
      : {}
  const grant = await callMedia<UploadGrant>(client, {
    action: 'upload-url',
    mimeType: file.type,
    size: file.size,
    name,
    ...(options.space === undefined ? {} : { space: options.space }),
    ...contextBody,
  })
  if (signal?.aborted) throw aborted()
  const stored = await (options.putFile ?? putWithProgress)(grant.upload.url, grant.upload.headers, file, { ...(onProgress === undefined ? {} : { onProgress }), ...(signal === undefined ? {} : { signal }) })
  if (!stored.ok) throw new MediaRequestError('upload_failed', 'The file could not be uploaded.')
  if (signal?.aborted) throw aborted()
  const attempts = options.completeAttempts ?? 3
  for (let attempt = 1; ; attempt++) {
    try {
      const done = await callMedia<{ assetId: string }>(client, { action: 'complete-upload', uploadId: grant.uploadId })
      return done.assetId
    } catch (error) {
      if (!(error instanceof MediaRequestError) || error.code !== 'not_ready' || attempt >= attempts) throw error
      await pause(options.pauseMs ?? 500)
    }
  }
}

export async function publishMedia(client: SupabaseClient, id: string): Promise<void> {
  await callMedia(client, { action: 'publish', id })
}

export async function publishMediaBatch(client: SupabaseClient, ids: readonly string[], options: { rollbackNewOnFailure?: boolean } = {}): Promise<BatchPublishResult> {
  return callMedia<BatchPublishResult>(client, {
    action: 'publish-batch',
    ids: [...ids],
    ...(options.rollbackNewOnFailure === true ? { rollbackNewOnFailure: true } : {}),
  })
}

export async function unpublishMedia(client: SupabaseClient, id: string): Promise<{ cleanupPending: boolean }> {
  return callMedia<{ cleanupPending: boolean }>(client, { action: 'unpublish', id })
}

export async function deleteMedia(client: SupabaseClient, id: string): Promise<{ cleanupPending: boolean }> {
  return callMedia<{ cleanupPending: boolean }>(client, { action: 'delete', id })
}

export interface MediaReadGrant {
  url: string
  expiresAt: string | null
}

export async function readMediaUrlGrant(client: SupabaseClient, id: string): Promise<MediaReadGrant> {
  const grant = await callMedia<{ url: string; expiresAt?: string | null }>(client, { action: 'read-url', id })
  return { url: grant.url, expiresAt: grant.expiresAt ?? null }
}

export async function readMediaUrl(client: SupabaseClient, id: string): Promise<string> {
  const grant = await readMediaUrlGrant(client, id)
  return grant.url
}

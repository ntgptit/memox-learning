import { fromSqlState, MediaError } from './errors.ts'
import type { SniffFormat } from './sniff.ts'

// The service_media_* functions of migrations 20261111000000 and 20261114120000 (personal space), as the media logic sees them. Every call that acts for a person
// takes the verified actor id; the database checks the role again.

export interface MediaRule {
  mimeType: string
  kind: 'audio' | 'image' | 'document' | 'video'
  extension: string
  maxBytes: number
  sniffFormat: SniffFormat
}

export interface UploadTicket {
  uploadKey: string
  finalKey: string
  expiresAt: Date
  kind: MediaRule['kind']
}

export interface UploadRecord {
  status: 'pending' | 'completed' | 'failed'
  uploadKey: string
  finalKey: string
  mimeType: string
  declaredSize: number
  failure: string | null
}

export interface PublishPlan {
  objectPath: string
  mimeType: string
  alreadyPublished: boolean
}

export type TaskKind = 'delete_public_object' | 'delete_private_object' | 'purge_cdn'

export interface CleanupTask {
  id: number
  kind: TaskKind
  objectKey: string
}

export interface ResolvedMedia {
  objectPath: string
  mimeType: string
  status: 'draft' | 'published'
  isEditor: boolean
}

/** Where an upload goes: the system library (editors), the caller's own space (teachers: WBS-EDU-BE-013), or the caller's profile picture (anyone signed in, one image of at most 1 MiB, migration 20261118231326). */
export type MediaSpace = 'system' | 'personal' | 'avatar'

export type MediaModule = 'exams' | 'stories' | 'ebooks' | 'curated' | 'shared'
export type MediaEntityType = 'exam' | 'story' | 'story_chapter' | 'ebook' | 'ebook_chapter' | 'curated_deck'

export interface BeginUploadInput {
  id: string
  mimeType: string
  size: number
  name: string
  ttlSeconds: number
  /** Left out for the system library, so a database without the space parameter still answers. */
  space?: MediaSpace
  module?: MediaModule
  entityType?: MediaEntityType
  entityId?: string
}

export interface StoredObservation {
  mimeType: string | null
  size: number
  sniffedFormat: SniffFormat | null
}

export interface MediaDatabase {
  isEditor(actor: string): Promise<boolean>
  rules(): Promise<MediaRule[]>
  beginUpload(actor: string, input: BeginUploadInput): Promise<UploadTicket>
  getUpload(actor: string, id: string): Promise<UploadRecord>
  /** "registered", "already_registered" or "rejected:<reason>". */
  completeUpload(actor: string, id: string, observed: StoredObservation): Promise<string>
  expireUploads(): Promise<{ id: string; uploadKey: string }[]>
  preparePublish(actor: string, id: string): Promise<PublishPlan>
  commitPublish(actor: string, id: string): Promise<void>
  unpublish(actor: string, id: string): Promise<CleanupTask[]>
  remove(actor: string, id: string): Promise<CleanupTask[]>
  resolve(actor: string, id: string): Promise<ResolvedMedia | null>
  openTasks(limit: number, objectKey?: string): Promise<CleanupTask[]>
  taskDone(id: number): Promise<void>
  taskFailed(id: number, error: string): Promise<void>
  enqueueTask(kind: TaskKind, objectKey: string): Promise<void>
  publicKeys(): Promise<Set<string>>
  privateKeys(): Promise<Set<string>>
  pendingUploadKeys(): Promise<Set<string>>
  /** Recomputes the media quota of every owner from their files and open uploads; how many rows were wrong. */
  reconcileQuota(): Promise<number>
  /** The Google picture URL of a user who has no profile picture yet; null otherwise. */
  providerAvatarUrl(actor: string): Promise<string | null>
  /** Attaches an imported picture when the user still has none; false (and the asset dropped) otherwise. */
  attachProviderAvatar(actor: string, assetId: string): Promise<boolean>
}

/** What supabase-js's client offers that this needs; a test passes a fake. */
export interface RpcClient {
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>
}

type Row = Record<string, unknown>

const text = (row: Row, name: string): string => String(row[name])
const rowsOf = (data: unknown): Row[] => (Array.isArray(data) ? (data as Row[]) : [])

function taskOf(row: Row): CleanupTask {
  return { id: Number(row.task_id), kind: text(row, 'kind') as TaskKind, objectKey: text(row, 'object_key') }
}

export function createRpcDatabase(client: RpcClient): MediaDatabase {
  const call = async (name: string, args: Record<string, unknown> = {}): Promise<unknown> => {
    const { data, error } = await client.rpc(name, args)
    if (error !== null) throw fromSqlState(error.code, error.message)
    return data
  }
  // A function returning "setof text" comes back as an array of strings.
  const keys = async (name: string): Promise<Set<string>> => {
    const data = await call(name)
    return new Set(Array.isArray(data) ? data.map(String) : [])
  }
  const first = (data: unknown): Row => {
    const row = rowsOf(data)[0]
    if (row === undefined) throw new MediaError('internal', 'The database returned no row.')
    return row
  }

  return {
    async providerAvatarUrl(actor) {
      const data = await call('fc_accounts_get_provider_avatar_service', { p_actor: actor })
      return typeof data === 'string' && data !== '' ? data : null
    },
    async attachProviderAvatar(actor, assetId) {
      return (await call('fc_accounts_attach_provider_avatar_service', { p_actor: actor, p_asset: assetId })) === true
    },
    async isEditor(actor) {
      return (await call('fc_media_check_actor_editor', { p_actor: actor })) === true
    },
    async rules() {
      return rowsOf(await call('fc_media_get_rules_service')).map((row) => ({
        mimeType: text(row, 'mime_type'),
        kind: text(row, 'kind') as MediaRule['kind'],
        extension: text(row, 'extension'),
        maxBytes: Number(row.max_bytes),
        sniffFormat: text(row, 'sniff_format') as SniffFormat,
      }))
    },
    async beginUpload(actor, input) {
      const row = first(
        await call('fc_media_begin_upload', {
          p_actor: actor,
          p_id: input.id,
          p_mime: input.mimeType,
          p_size: input.size,
          p_name: input.name,
          p_ttl_seconds: input.ttlSeconds,
          ...(input.space === 'personal' || input.space === 'avatar' ? { p_space: input.space } : {}),
          ...(input.module === undefined ? {} : { p_module: input.module }),
          ...(input.entityType === undefined ? {} : { p_entity_type: input.entityType }),
          ...(input.entityId === undefined ? {} : { p_entity_id: input.entityId }),
        }),
      )
      return { uploadKey: text(row, 'upload_key'), finalKey: text(row, 'final_key'), expiresAt: new Date(text(row, 'expires_at')), kind: text(row, 'kind') as MediaRule['kind'] }
    },
    async getUpload(actor, id) {
      const row = first(await call('fc_media_get_upload', { p_actor: actor, p_id: id }))
      return {
        status: text(row, 'status') as UploadRecord['status'],
        uploadKey: text(row, 'upload_key'),
        finalKey: text(row, 'final_key'),
        mimeType: text(row, 'mime_type'),
        declaredSize: Number(row.declared_size),
        failure: row.failure === null ? null : text(row, 'failure'),
      }
    },
    async completeUpload(actor, id, observed) {
      const outcome = await call('fc_media_complete_upload', {
        p_actor: actor,
        p_id: id,
        p_stored_mime: observed.mimeType,
        p_stored_size: observed.size,
        p_sniffed_format: observed.sniffedFormat,
      })
      return String(outcome)
    },
    async expireUploads() {
      return rowsOf(await call('fc_media_expire_uploads')).map((row) => ({ id: text(row, 'id'), uploadKey: text(row, 'upload_key') }))
    },
    async preparePublish(actor, id) {
      const row = first(await call('fc_media_prepare_publish', { p_actor: actor, p_id: id }))
      return { objectPath: text(row, 'object_path'), mimeType: text(row, 'mime_type'), alreadyPublished: row.already_published === true }
    },
    async commitPublish(actor, id) {
      await call('fc_media_commit_publish', { p_actor: actor, p_id: id })
    },
    async unpublish(actor, id) {
      return rowsOf(await call('fc_media_unpublish_asset', { p_actor: actor, p_id: id })).map(taskOf)
    },
    async remove(actor, id) {
      return rowsOf(await call('fc_media_delete_asset', { p_actor: actor, p_id: id })).map(taskOf)
    },
    async resolve(actor, id) {
      const row = rowsOf(await call('fc_media_resolve_asset', { p_actor: actor, p_id: id }))[0]
      if (row === undefined) return null
      return {
        objectPath: text(row, 'object_path'),
        mimeType: text(row, 'mime_type'),
        status: text(row, 'status') as ResolvedMedia['status'],
        isEditor: row.is_editor === true,
      }
    },
    async openTasks(limit, objectKey) {
      return rowsOf(await call('fc_media_open_tasks', { p_limit: limit, p_object_key: objectKey ?? null })).map(taskOf)
    },
    async taskDone(id) {
      await call('fc_media_task_done', { p_task_id: id })
    },
    async taskFailed(id, error) {
      await call('fc_media_task_failed', { p_task_id: id, p_error: error })
    },
    async enqueueTask(kind, objectKey) {
      await call('fc_media_enqueue_task', { p_kind: kind, p_object_key: objectKey })
    },
    publicKeys: () => keys('fc_media_public_keys'),
    privateKeys: () => keys('fc_media_private_keys'),
    pendingUploadKeys: () => keys('fc_media_pending_upload_keys'),
    async reconcileQuota() {
      return Number(await call('fc_media_reconcile_quota'))
    },
  }
}

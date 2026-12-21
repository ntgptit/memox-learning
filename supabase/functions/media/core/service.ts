import type { CdnPurger } from './cdn.ts'
import type { MediaConfig } from './config.ts'
import type { CleanupTask, MediaDatabase, MediaEntityType, MediaModule, MediaRule, MediaSpace, StoredObservation } from './database.ts'
import { MediaError } from './errors.ts'
import { isExtensionOf, isMimeTypeOf, isServableMimeType } from './media-types.ts'
import { createProviderAvatarImport } from './provider-avatar.ts'
import { sniffFormat, SNIFF_BYTES } from './sniff.ts'
import { StorageError, type ObjectStorage } from './storage.ts'

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

export interface MediaServiceDeps {
  db: MediaDatabase
  storage: ObjectStorage
  cdn: CdnPurger
  config: Pick<MediaConfig, 'uploadTtlSeconds' | 'readTtlSeconds'>
  logger: Logger
  now: () => Date
  newId: () => string
  /** How the function fetches a Google picture (import-provider-avatar); the platform fetch when left out. */
  fetch?: typeof fetch
}

/** A published file is cached for at most this long by the CDN and browsers when no purge credential is set. */
const PUBLIC_CACHE_CONTROL = 'public, max-age=3600'
/** Drafts and member-only files must never be cached by a shared cache. */
const PRIVATE_CACHE_CONTROL = 'private, no-store'
/** A file in the public bucket this young may belong to a publication still being committed. */
const PUBLIC_ORPHAN_AGE_MS = 10 * 60 * 1000
/** An upload or a copy this old without a database record is abandoned. */
const ABANDONED_AGE_MS = 60 * 60 * 1000
const SWEEP_LIST_LIMIT = 1000
const SWEEP_TASK_LIMIT = 200

export interface UploadRequest {
  mimeType: string
  size: number
  name: string
  /** The caller's own space ('personal': the database checks the teacher role) or profile picture ('avatar': any signed-in account, an image of at most 1 MiB); both stay private and are read by their owner (a picture also by an admin). */
  space?: MediaSpace
  module?: MediaModule
  entityType?: MediaEntityType
  entityId?: string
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

export interface UploadGrant {
  uploadId: string
  kind: MediaRule['kind']
  upload: { url: string; method: 'PUT'; headers: Record<string, string>; expiresAt: string }
}

/** How many files `readUrls` resolves at the same time. */
const READ_URLS_PARALLEL = 10

export interface ReadGrant {
  url: string
  /** Null for a public URL, which does not expire by itself. */
  expiresAt: string | null
}

export interface SweepReport {
  expiredUploads: number
  tasksDone: number
  tasksFailed: number
  orphansDeleted: { public: number; uploads: number; private: number }
  /** Owners whose media quota usage had drifted and was corrected. */
  quotaFixed: number
  cdnPurgeConfigured: boolean
}

function normaliseType(value: string | null): string | null {
  if (value === null) return null
  return value.split(';')[0]?.trim().toLowerCase() ?? null
}

/** An R2 outage is a 502 for the caller; a refusal by R2 (a bad credential, a missing bucket) is our fault, a 500. */
function asMediaError(error: unknown): MediaError {
  if (error instanceof MediaError) return error
  if (error instanceof StorageError && error.retryable) return new MediaError('storage_unavailable', 'File storage is not available right now. Try again.', undefined, error)
  return new MediaError('internal', 'The request could not be completed.', undefined, error)
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown'
}

/** Runs a step whose failure must not fail the request; the reason goes to `onError`. */
async function attempt(action: () => Promise<unknown>, onError: (reason: string) => void): Promise<void> {
  try {
    await action()
  } catch (error) {
    onError(reasonOf(error))
  }
}

/**
 * The media library's use cases. It knows the database (rules, roles, state) and the object store only through their
 * interfaces. Order of effects keeps the two consistent: a file is verified before it becomes an asset, copied to the public
 * bucket before it is published, and unpublished or deleted in the database before R2 is touched (what R2 still holds is
 * queued as tasks that are repeated until they succeed).
 */
export function createMediaService(deps: MediaServiceDeps) {
  const { db, storage, cdn, logger, config } = deps

  function typeNotAllowed(): MediaError {
    return new MediaError('rule_violation', 'This file type is not allowed.', '23514')
  }

  async function ruleFor(mimeType: string): Promise<MediaRule> {
    const rule = (await db.rules()).find((candidate) => candidate.mimeType === mimeType)
    if (rule === undefined || !isMimeTypeOf(rule.mimeType, rule.sniffFormat) || !isExtensionOf(rule.extension, rule.sniffFormat)) throw typeNotAllowed()
    return rule
  }

  /** One cleanup task. Never throws: a failure is recorded on the task for the next attempt. */
  async function runTask(task: CleanupTask): Promise<boolean> {
    try {
      if (task.kind === 'delete_public_object' && (await db.publicKeys()).has(task.objectKey)) {
        // The file was published again after this removal was queued: deleting it now would break a live file.
        logger.warn('media.task_skipped', { task: task.id, key: task.objectKey })
      } else if (task.kind === 'delete_public_object') {
        await storage.delete('public', task.objectKey)
      }
      if (task.kind === 'delete_private_object') await storage.delete('draft', task.objectKey)
      if (task.kind === 'purge_cdn') {
        const result = await cdn.purge([storage.publicUrl(task.objectKey)])
        if (result === 'not_configured') logger.warn('media.cdn_purge_skipped', { key: task.objectKey })
      }
      await db.taskDone(task.id)
      return true
    } catch (error) {
      logger.warn('media.task_failed', { task: task.id, kind: task.kind, reason: reasonOf(error) })
      await attempt(() => db.taskFailed(task.id, reasonOf(error)), () => undefined)
      return false
    }
  }

  async function runTasks(tasks: readonly CleanupTask[]): Promise<{ done: number; failed: number }> {
    let done = 0
    let failed = 0
    for (const task of tasks) {
      if (await runTask(task)) done++
      else failed++
    }
    return { done, failed }
  }

  /** Deletes an object now; if R2 refuses, queues the deletion instead so it is not forgotten. */
  async function deleteOrQueue(bucket: 'draft' | 'public', key: string): Promise<void> {
    try {
      await storage.delete(bucket, key)
    } catch (error) {
      logger.warn('media.delete_queued', { bucket, key, reason: reasonOf(error) })
      await attempt(() => db.enqueueTask(bucket === 'draft' ? 'delete_private_object' : 'delete_public_object', key), (reason) => logger.error('media.enqueue_failed', { bucket, key, reason }))
    }
  }

  async function requestUpload(actor: string, request: UploadRequest): Promise<UploadGrant> {
    const id = deps.newId()
    if (!isServableMimeType(request.mimeType)) throw typeNotAllowed()
    try {
      const ticket = await db.beginUpload(actor, {
        id,
        mimeType: request.mimeType,
        size: request.size,
        name: request.name,
        ttlSeconds: config.uploadTtlSeconds,
        ...(request.space === 'personal' || request.space === 'avatar' ? { space: request.space } : {}),
        ...(request.module === undefined ? {} : { module: request.module }),
        ...(request.entityType === undefined ? {} : { entityType: request.entityType }),
        ...(request.entityId === undefined ? {} : { entityId: request.entityId }),
      })
      const presigned = await storage.presignUpload('draft', ticket.uploadKey, request.mimeType, config.uploadTtlSeconds)
      logger.info('media.upload_started', { upload: id, kind: ticket.kind, size: request.size, space: request.space ?? 'system' })
      return { uploadId: id, kind: ticket.kind, upload: { url: presigned.url, method: 'PUT', headers: presigned.headers, expiresAt: ticket.expiresAt.toISOString() } }
    } catch (error) {
      // The ticket's foreign keys are its type and its owner; an owner deleted meanwhile is no caller any more, so this is the type: an admin deleted the rule while the ticket was being opened.
      if (error instanceof MediaError && error.sqlstate === '23503') throw typeNotAllowed()
      throw asMediaError(error)
    }
  }

  /** What R2 actually holds for a ticket: the stored size and type, and the format of the first bytes. */
  async function observe(uploadKey: string, rule: MediaRule): Promise<{ observation: StoredObservation } | null> {
    const info = await storage.head('draft', uploadKey)
    if (info === null) return null
    // An object over the limit is not read at all: the database rejects it by its size.
    const head = info.size > 0 && info.size <= rule.maxBytes ? await storage.readRange('draft', uploadKey, 0, Math.min(info.size, SNIFF_BYTES) - 1) : new Uint8Array(0)
    return { observation: { mimeType: normaliseType(info.contentType), size: info.size, sniffedFormat: sniffFormat(head) } }
  }

  async function completeUpload(actor: string, uploadId: string): Promise<{ assetId: string }> {
    try {
      const ticket = await db.getUpload(actor, uploadId)
      if (ticket.status === 'failed') throw new MediaError('rejected', `The upload was rejected: ${ticket.failure ?? 'failed'}.`)
      if (ticket.status === 'completed') {
        // A repeat: make sure the file is where the asset says, then answer as before.
        if ((await storage.head('draft', ticket.finalKey)) === null) throw new MediaError('conflict', 'The file is missing from storage.')
        return { assetId: uploadId }
      }

      const rule = await ruleFor(ticket.mimeType)
      const observed = await observe(ticket.uploadKey, rule)
      if (observed === null) throw new MediaError('not_ready', 'The file has not been uploaded yet.')
      const { observation } = observed

      // The database decides; copying first only when the file looks right keeps a bad file from ever reaching a final key.
      const plausible = observation.size === ticket.declaredSize && observation.mimeType === ticket.mimeType && observation.sniffedFormat === rule.sniffFormat
      if (plausible) await storage.copy('draft', ticket.uploadKey, 'draft', ticket.finalKey, { contentType: ticket.mimeType, cacheControl: PRIVATE_CACHE_CONTROL })

      const outcome = await db.completeUpload(actor, uploadId, observation)
      if (outcome.startsWith('rejected:')) {
        await deleteOrQueue('draft', ticket.uploadKey)
        if (plausible) await deleteOrQueue('draft', ticket.finalKey)
        logger.warn('media.upload_rejected', { upload: uploadId, reason: outcome })
        throw new MediaError('rejected', `The file was rejected: ${outcome.slice('rejected:'.length)}.`)
      }
      // The quarantine copy is no longer needed; if it cannot be deleted now the sweeper will.
      await attempt(() => storage.delete('draft', ticket.uploadKey), (reason) => logger.warn('media.quarantine_left', { upload: uploadId, reason }))
      logger.info('media.upload_completed', { upload: uploadId, outcome })
      return { assetId: uploadId }
    } catch (error) {
      throw asMediaError(error)
    }
  }

  /** Makes sure the public bucket holds the file (a copy is harmless to repeat). */
  async function ensurePublicCopy(objectPath: string, mimeType: string): Promise<void> {
    if (!isServableMimeType(mimeType)) throw typeNotAllowed()
    if ((await storage.head('draft', objectPath)) === null) throw new MediaError('conflict', 'The file is missing from storage.')
    await storage.copy('draft', objectPath, 'public', objectPath, { contentType: mimeType, cacheControl: PUBLIC_CACHE_CONTROL })
  }

  async function publish(actor: string, id: string): Promise<{ id: string; url: string }> {
    const result = await publishOne(actor, id)
    return { id: result.id, url: result.url }
  }

  async function publishOne(actor: string, id: string): Promise<{ id: string; url: string; alreadyPublished: boolean }> {
    let copiedNow = false
    let plan
    try {
      plan = await db.preparePublish(actor, id)
      const hadCopy = plan.alreadyPublished && (await storage.head('public', plan.objectPath)) !== null
      if (!hadCopy) {
        await ensurePublicCopy(plan.objectPath, plan.mimeType)
        copiedNow = !plan.alreadyPublished
      }
      await db.commitPublish(actor, id)
    } catch (error) {
      // A copy made for a publication that did not happen must not stay readable by anyone with the URL.
      if (copiedNow && plan !== undefined) await deleteOrQueue('public', plan.objectPath)
      throw asMediaError(error)
    }
    logger.info('media.published', { asset: id, alreadyPublished: plan.alreadyPublished })
    return { id, url: storage.publicUrl(plan.objectPath), alreadyPublished: plan.alreadyPublished }
  }

  async function publishBatch(actor: string, ids: readonly string[], options: { rollbackNewOnFailure?: boolean } = {}): Promise<BatchPublishResult> {
    if (!(await db.isEditor(actor))) throw new MediaError('forbidden', 'You may not do this.')
    const unique = [...new Set(ids)]
    const results: BatchPublishItemResult[] = []
    const newlyPublished: string[] = []
    let published = 0
    let alreadyPublished = 0
    let failed = 0
    for (const id of unique) {
      try {
        const done = await publishOne(actor, id)
        if (done.alreadyPublished) {
          alreadyPublished++
          results.push({ id, status: 'already_published', url: done.url })
        } else {
          published++
          newlyPublished.push(id)
          results.push({ id, status: 'published', url: done.url })
        }
      } catch (error) {
        const mediaError = asMediaError(error)
        failed++
        results.push({ id, status: 'failed', errorCode: mediaError.code, errorMessage: mediaError.message })
      }
    }
    let rolledBack = 0
    if (failed > 0 && options.rollbackNewOnFailure === true) {
      for (const id of newlyPublished) {
        try {
          await unpublish(actor, id)
          rolledBack++
        } catch (error) {
          logger.warn('media.batch_rollback_failed', { asset: id, reason: reasonOf(error) })
        }
      }
    }
    logger.info('media.batch_published', { total: unique.length, published, alreadyPublished, failed, rolledBack })
    return { results, summary: { total: unique.length, published, alreadyPublished, failed, rolledBack } }
  }

  async function unpublish(actor: string, id: string): Promise<{ id: string; cleanupPending: boolean }> {
    try {
      const tasks = await db.unpublish(actor, id)
      const result = await runTasks(tasks)
      logger.info('media.unpublished', { asset: id, tasks: tasks.length, failed: result.failed })
      return { id, cleanupPending: result.failed > 0 }
    } catch (error) {
      throw asMediaError(error)
    }
  }

  async function remove(actor: string, id: string): Promise<{ id: string; cleanupPending: boolean }> {
    try {
      const tasks = await db.remove(actor, id)
      const result = await runTasks(tasks)
      logger.info('media.deleted', { asset: id, tasks: tasks.length, failed: result.failed })
      return { id, cleanupPending: result.failed > 0 }
    } catch (error) {
      throw asMediaError(error)
    }
  }

  async function readUrl(actor: string, id: string): Promise<ReadGrant> {
    try {
      const media = await db.resolve(actor, id)
      // A draft is invisible to a learner, exactly as if it did not exist.
      if (media === null) throw new MediaError('not_found', 'Unknown file.')
      // A published file is public content: the CDN serves it. A draft (only an editor gets here) is read through a short signed URL.
      if (media.status === 'published') return { url: storage.publicUrl(media.objectPath), expiresAt: null }
      const signed = await storage.presignDownload('draft', media.objectPath, config.readTtlSeconds)
      return { url: signed.url, expiresAt: signed.expiresAt.toISOString() }
    } catch (error) {
      throw asMediaError(error)
    }
  }

  /**
   * The public URLs of several published files in one call (an exam shows dozens: WBS 9.5). A file the caller may not see as a
   * published one (unknown, or a draft) is simply left out, so the answer never tells a learner that a draft exists; an editor
   * reads a draft through `readUrl`, which signs it.
   */
  async function readUrls(actor: string, ids: readonly string[]): Promise<{ urls: Record<string, string> }> {
    try {
      const urls: Record<string, string> = {}
      const unique = [...new Set(ids)]
      // A few at a time: each is one round trip to the database.
      for (let start = 0; start < unique.length; start += READ_URLS_PARALLEL) {
        const batch = unique.slice(start, start + READ_URLS_PARALLEL)
        const resolved = await Promise.all(batch.map((id) => db.resolve(actor, id)))
        batch.forEach((id, index) => {
          const media = resolved[index]
          if (media !== null && media !== undefined && media.status === 'published') urls[id] = storage.publicUrl(media.objectPath)
        })
      }
      return { urls }
    } catch (error) {
      throw asMediaError(error)
    }
  }

  /** Deletes the objects of a bucket under a prefix that are older than a limit and not in the allowed set. */
  async function deleteOrphans(bucket: 'draft' | 'public', prefix: string, keep: Set<string>, minAgeMs: number, skip?: (key: string) => boolean): Promise<number> {
    const cutoff = deps.now().getTime() - minAgeMs
    const listed = await storage.list(bucket, prefix, SWEEP_LIST_LIMIT)
    let deleted = 0
    for (const object of listed) {
      if (keep.has(object.key) || object.lastModified.getTime() > cutoff || skip?.(object.key) === true) continue
      try {
        await storage.delete(bucket, object.key)
        deleted++
      } catch (error) {
        logger.warn('media.orphan_delete_failed', { bucket, key: object.key, reason: reasonOf(error) })
      }
    }
    return deleted
  }

  /**
   * Housekeeping, safe to repeat and to run concurrently: expired uploads, queued cleanup tasks, and orphan objects.
   * `actor` is the signed-in person asking (an editor or admin), or null for the scheduler, which the caller authenticated by secret.
   */
  async function sweep(actor: string | null): Promise<SweepReport> {
    if (actor !== null && !(await db.isEditor(actor))) throw new MediaError('forbidden', 'You may not do this.')
    const report: SweepReport = { expiredUploads: 0, tasksDone: 0, tasksFailed: 0, orphansDeleted: { public: 0, uploads: 0, private: 0 }, quotaFixed: 0, cdnPurgeConfigured: cdn.configured }
    try {
      const expired = await db.expireUploads()
      report.expiredUploads = expired.length
      for (const upload of expired) await deleteOrQueue('draft', upload.uploadKey)

      const tasks = await runTasks(await db.openTasks(SWEEP_TASK_LIMIT))
      report.tasksDone = tasks.done
      report.tasksFailed = tasks.failed

      report.orphansDeleted.public = await deleteOrphans('public', '', await db.publicKeys(), PUBLIC_ORPHAN_AGE_MS)
      report.orphansDeleted.uploads = await deleteOrphans('draft', 'uploads/', await db.pendingUploadKeys(), ABANDONED_AGE_MS)
      report.orphansDeleted.private = await deleteOrphans('draft', '', await db.privateKeys(), ABANDONED_AGE_MS, (key) => key.startsWith('uploads/'))
      // Last: expired uploads have given their reservations back by now.
      report.quotaFixed = await db.reconcileQuota()
    } catch (error) {
      throw asMediaError(error)
    }
    logger.info('media.swept', { ...report })
    return report
  }

  const importProviderAvatar = createProviderAvatarImport({
    db,
    storage,
    logger,
    fetch: deps.fetch ?? ((input, init) => fetch(input, init)),
    newId: deps.newId,
    uploadTtlSeconds: config.uploadTtlSeconds,
    completeUpload,
  })

  return { requestUpload, completeUpload, publish, publishBatch, unpublish, remove, readUrl, readUrls, sweep, importProviderAvatar }
}

export type MediaService = ReturnType<typeof createMediaService>

import type { BeginUploadInput, MediaSpace, CleanupTask, MediaDatabase, MediaRule, PublishPlan, ResolvedMedia, StoredObservation, TaskKind, UploadRecord, UploadTicket } from '../database.ts'
import { fromSqlState } from '../errors.ts'

// A stand-in for the service_media_* functions that follows the same rules (the real ones are tested on PostgreSQL in
// supabase/tests/media-library.sql). It lets the function's own tests script outcomes and inject failures.

const MIB = 1024 * 1024
const AVATAR_MAX_BYTES = MIB
export const RULES: MediaRule[] = [
  { mimeType: 'audio/mpeg', kind: 'audio', extension: 'mp3', maxBytes: 20 * MIB, sniffFormat: 'mp3' },
  { mimeType: 'audio/mp4', kind: 'audio', extension: 'm4a', maxBytes: 20 * MIB, sniffFormat: 'mp4' },
  { mimeType: 'image/png', kind: 'image', extension: 'png', maxBytes: 5 * MIB, sniffFormat: 'png' },
  { mimeType: 'image/jpeg', kind: 'image', extension: 'jpg', maxBytes: 5 * MIB, sniffFormat: 'jpeg' },
  { mimeType: 'application/pdf', kind: 'document', extension: 'pdf', maxBytes: 10 * MIB, sniffFormat: 'pdf' },
  { mimeType: 'video/mp4', kind: 'video', extension: 'mp4', maxBytes: 100 * MIB, sniffFormat: 'mp4' },
  { mimeType: 'video/webm', kind: 'video', extension: 'webm', maxBytes: 100 * MIB, sniffFormat: 'webm' },
]

export const EDITOR = '00000000-0000-4000-8000-0000000000a2'
export const LEARNER = '00000000-0000-4000-8000-0000000000a3'
export const OTHER_EDITOR = '00000000-0000-4000-8000-0000000000a1'

interface Ticket extends UploadRecord {
  id: string
  actor: string
  kind: MediaRule['kind']
  space?: MediaSpace
  module?: BeginUploadInput['module']
  entityType?: BeginUploadInput['entityType']
  entityId?: BeginUploadInput['entityId']
}

export interface Asset {
  id: string
  objectPath: string
  mimeType: string
  status: 'draft' | 'published'
  module?: BeginUploadInput['module']
  entityType?: BeginUploadInput['entityType']
  entityId?: BeginUploadInput['entityId']
}

interface TaskRow extends CleanupTask {
  attempts: number
  lastError: string | null
  done: boolean
}

export class FakeDatabase implements MediaDatabase {
  readonly editors = new Set([EDITOR, OTHER_EDITOR])
  readonly tickets = new Map<string, Ticket>()
  readonly assets = new Map<string, Asset>()
  readonly tasks: TaskRow[] = []
  /** Asset ids a question still uses: deleting one is refused. */
  readonly referenced = new Set<string>()
  readonly calls: string[] = []
  /** Google picture URL of each user, as auth.identities would hold it. */
  readonly providerAvatars = new Map<string, string>()
  /** The attached profile picture of each user (user_avatars). */
  readonly avatars = new Map<string, string>()
  /** Users whose next attach finds a picture set meanwhile. */
  readonly attachLoses = new Set<string>()
  private readonly failures: { method: string; error: Error; times: number }[] = []
  private nextTask = 1
  private readonly now: () => Date

  constructor(now: () => Date = () => new Date()) {
    this.now = now
  }

  failNext(method: string, error: Error, times = 1): void {
    this.failures.push({ method, error, times })
  }

  private enter(method: string): void {
    this.calls.push(method)
    const failure = this.failures.find((candidate) => candidate.times > 0 && candidate.method === method)
    if (failure === undefined) return
    failure.times--
    throw failure.error
  }

  private assertEditor(actor: string | null): void {
    if (actor === null || !this.editors.has(actor)) throw fromSqlState('42501', 'editor or admin role required')
  }

  private enqueue(kind: TaskKind, objectKey: string): void {
    this.tasks.push({ id: this.nextTask++, kind, objectKey, attempts: 0, lastError: null, done: false })
  }

  isEditor(actor: string): Promise<boolean> {
    this.enter('isEditor')
    return Promise.resolve(this.editors.has(actor))
  }

  rules(): Promise<MediaRule[]> {
    this.enter('rules')
    return Promise.resolve(RULES)
  }

  beginUpload(actor: string, input: BeginUploadInput): Promise<UploadTicket> {
    this.enter('beginUpload')
    if (input.space !== 'avatar') this.assertEditor(actor)
    const rule = RULES.find((candidate) => candidate.mimeType === input.mimeType)
    if (rule === undefined) throw fromSqlState('23514', `file type ${input.mimeType} is not allowed`)
    if (input.space === 'avatar' && (rule.kind !== 'image' || input.size > AVATAR_MAX_BYTES)) throw fromSqlState('23514', 'a profile picture is an image of at most 1 MiB')
    if (input.size <= 0 || input.size > rule.maxBytes) throw fromSqlState('23514', `a ${rule.kind} may be at most ${rule.maxBytes} bytes`)
    if (this.tickets.has(input.id)) throw fromSqlState('23505', 'duplicate')
    const pending = [...this.tickets.values()].filter((ticket) => ticket.actor === actor && ticket.status === 'pending').length
    if (pending >= 20) throw fromSqlState('53400', 'too many')
    const ticket: Ticket = {
      id: input.id,
      actor,
      kind: rule.kind,
      status: 'pending',
      uploadKey: `uploads/${input.id}`,
      finalKey: `${input.id}.${rule.extension}`,
      mimeType: input.mimeType,
      declaredSize: input.size,
      failure: null,
      ...(input.space === undefined ? {} : { space: input.space }),
      ...(input.module === undefined ? {} : { module: input.module }),
      ...(input.entityType === undefined ? {} : { entityType: input.entityType }),
      ...(input.entityId === undefined ? {} : { entityId: input.entityId }),
    }
    this.tickets.set(input.id, ticket)
    return Promise.resolve({ uploadKey: ticket.uploadKey, finalKey: ticket.finalKey, expiresAt: new Date(this.now().getTime() + input.ttlSeconds * 1000), kind: rule.kind })
  }

  private ticketOf(actor: string, id: string): Ticket {
    const ticket = this.tickets.get(id)
    if (ticket?.space !== 'avatar') this.assertEditor(actor)
    if (ticket === undefined) throw fromSqlState('22023', 'unknown upload')
    if (ticket.actor !== actor) throw fromSqlState('42501', 'this upload belongs to someone else')
    return ticket
  }

  getUpload(actor: string, id: string): Promise<UploadRecord> {
    this.enter('getUpload')
    const { status, uploadKey, finalKey, mimeType, declaredSize, failure } = this.ticketOf(actor, id)
    return Promise.resolve({ status, uploadKey, finalKey, mimeType, declaredSize, failure })
  }

  completeUpload(actor: string, id: string, observed: StoredObservation): Promise<string> {
    this.enter('completeUpload')
    const ticket = this.ticketOf(actor, id)
    if (ticket.status === 'completed') return Promise.resolve('already_registered')
    if (ticket.status === 'failed') return Promise.resolve(`rejected:${ticket.failure}`)
    const rule = RULES.find((candidate) => candidate.mimeType === ticket.mimeType)
    if (rule === undefined) throw fromSqlState('22023', 'unknown type')
    let reason: string | null = null
    if (observed.size <= 0) reason = 'empty'
    else if (observed.size > rule.maxBytes) reason = 'too_large'
    else if (observed.size !== ticket.declaredSize) reason = 'size_mismatch'
    else if (observed.mimeType !== ticket.mimeType) reason = 'type_mismatch'
    else if (observed.sniffedFormat !== rule.sniffFormat) reason = 'content_mismatch'
    if (reason !== null) {
      ticket.status = 'failed'
      ticket.failure = reason
      return Promise.resolve(`rejected:${reason}`)
    }
    this.assets.set(id, {
      id,
      objectPath: ticket.finalKey,
      mimeType: ticket.mimeType,
      status: 'draft',
      ...(ticket.module === undefined ? {} : { module: ticket.module }),
      ...(ticket.entityType === undefined ? {} : { entityType: ticket.entityType }),
      ...(ticket.entityId === undefined ? {} : { entityId: ticket.entityId }),
    })
    ticket.status = 'completed'
    return Promise.resolve('registered')
  }

  expireUploads(): Promise<{ id: string; uploadKey: string }[]> {
    this.enter('expireUploads')
    const expired = [...this.tickets.values()].filter((ticket) => ticket.status === 'pending' && ticket.failure === 'expire-now')
    for (const ticket of expired) {
      ticket.status = 'failed'
      ticket.failure = 'expired'
    }
    return Promise.resolve(expired.map((ticket) => ({ id: ticket.id, uploadKey: ticket.uploadKey })))
  }

  preparePublish(actor: string, id: string): Promise<PublishPlan> {
    this.enter('preparePublish')
    this.assertEditor(actor)
    const asset = this.assets.get(id)
    if (asset === undefined) throw fromSqlState('22023', 'unknown media')
    return Promise.resolve({ objectPath: asset.objectPath, mimeType: asset.mimeType, alreadyPublished: asset.status === 'published' })
  }

  commitPublish(actor: string, id: string): Promise<void> {
    this.enter('commitPublish')
    this.assertEditor(actor)
    const asset = this.assets.get(id)
    if (asset === undefined) throw fromSqlState('22023', 'unknown media')
    if (asset.status === 'published') return Promise.resolve()
    asset.status = 'published'
    for (const task of this.tasks) if (!task.done && task.objectKey === asset.objectPath && task.kind !== 'delete_private_object') task.done = true
    return Promise.resolve()
  }

  unpublish(actor: string, id: string): Promise<CleanupTask[]> {
    this.enter('unpublish')
    this.assertEditor(actor)
    const asset = this.assets.get(id)
    if (asset === undefined) throw fromSqlState('22023', 'unknown media')
    if (asset.status === 'published') {
      this.enqueue('delete_public_object', asset.objectPath)
      this.enqueue('purge_cdn', asset.objectPath)
      asset.status = 'draft'
    }
    return Promise.resolve(this.openFor(asset.objectPath))
  }

  remove(actor: string, id: string): Promise<CleanupTask[]> {
    this.enter('remove')
    this.assertEditor(actor)
    const asset = this.assets.get(id)
    if (asset === undefined) return Promise.resolve([])
    if (asset.status === 'published') throw fromSqlState('23514', 'unpublish the file before deleting it')
    if (this.referenced.has(id)) throw fromSqlState('23503', 'still in use')
    this.assets.delete(id)
    this.enqueue('delete_private_object', asset.objectPath)
    this.enqueue('delete_public_object', asset.objectPath)
    this.enqueue('purge_cdn', asset.objectPath)
    return Promise.resolve(this.openFor(asset.objectPath))
  }

  private openFor(objectKey: string): CleanupTask[] {
    return this.tasks.filter((task) => !task.done && task.objectKey === objectKey).map(({ id, kind, objectKey: key }) => ({ id, kind, objectKey: key }))
  }

  resolve(actor: string, id: string): Promise<ResolvedMedia | null> {
    this.enter('resolve')
    const asset = this.assets.get(id)
    const isEditor = this.editors.has(actor)
    if (asset === undefined || (!isEditor && asset.status !== 'published')) return Promise.resolve(null)
    return Promise.resolve({ objectPath: asset.objectPath, mimeType: asset.mimeType, status: asset.status, isEditor })
  }

  openTasks(limit: number, objectKey?: string): Promise<CleanupTask[]> {
    this.enter('openTasks')
    return Promise.resolve(this.tasks.filter((task) => !task.done && (objectKey === undefined || task.objectKey === objectKey)).slice(0, limit).map(({ id, kind, objectKey: key }) => ({ id, kind, objectKey: key })))
  }

  taskDone(id: number): Promise<void> {
    this.enter('taskDone')
    const task = this.tasks.find((candidate) => candidate.id === id)
    if (task !== undefined) task.done = true
    return Promise.resolve()
  }

  taskFailed(id: number, error: string): Promise<void> {
    this.enter('taskFailed')
    const task = this.tasks.find((candidate) => candidate.id === id)
    if (task === undefined) return Promise.resolve()
    task.attempts++
    task.lastError = error
    return Promise.resolve()
  }

  enqueueTask(kind: TaskKind, objectKey: string): Promise<void> {
    this.enter('enqueueTask')
    this.enqueue(kind, objectKey)
    return Promise.resolve()
  }

  publicKeys(): Promise<Set<string>> {
    return Promise.resolve(new Set([...this.assets.values()].filter((asset) => asset.status === 'published').map((asset) => asset.objectPath)))
  }

  privateKeys(): Promise<Set<string>> {
    const keys = new Set([...this.assets.values()].map((asset) => asset.objectPath))
    for (const ticket of this.tickets.values()) if (ticket.status === 'pending') keys.add(ticket.finalKey)
    return Promise.resolve(keys)
  }

  /** Test hook: what the next reconciliation reports. */
  quotaDrift = 0

  reconcileQuota(): Promise<number> {
    this.enter('reconcileQuota')
    const fixed = this.quotaDrift
    this.quotaDrift = 0
    return Promise.resolve(fixed)
  }

  providerAvatarUrl(actor: string): Promise<string | null> {
    this.enter('providerAvatarUrl')
    return Promise.resolve(this.avatars.has(actor) ? null : (this.providerAvatars.get(actor) ?? null))
  }

  attachProviderAvatar(actor: string, assetId: string): Promise<boolean> {
    this.enter('attachProviderAvatar')
    const ticket = this.tickets.get(assetId)
    if (ticket === undefined || ticket.actor !== actor || ticket.space !== 'avatar' || !this.assets.has(assetId)) throw fromSqlState('42501', "that file is not one of this user's uploaded pictures")
    if (this.attachLoses.delete(actor) || this.avatars.has(actor)) {
      this.assets.delete(assetId)
      this.enqueue('delete_private_object', ticket.finalKey)
      return Promise.resolve(false)
    }
    this.avatars.set(actor, assetId)
    return Promise.resolve(true)
  }

  pendingUploadKeys(): Promise<Set<string>> {
    return Promise.resolve(new Set([...this.tickets.values()].filter((ticket) => ticket.status === 'pending').map((ticket) => ticket.uploadKey)))
  }

  /** Test helper: an asset that is registered and whose object is in the draft bucket. */
  addAsset(asset: Asset): void {
    this.assets.set(asset.id, asset)
  }

  /** Test helper: marks a pending ticket as abandoned, so the next expireUploads returns it. */
  abandon(id: string): void {
    const ticket = this.tickets.get(id)
    if (ticket !== undefined) ticket.failure = 'expire-now'
  }
}

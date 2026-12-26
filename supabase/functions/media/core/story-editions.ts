import type { MediaConfig } from './config.ts'
import { MediaError } from './errors.ts'
import type { Logger } from './service.ts'
import { sha256Hex } from './sigv4.ts'
import type { ObjectStorage } from './storage.ts'
import type { StoryEditionDatabase, WaitingEdition } from './story-edition-database.ts'

// The reading documents of stories in object storage (docs/product/features/stories-editions.md, ED14 to ED16 and section 6.1).
// The database holds an index row per chapter and language; the text is one object per document, named by the SHA-256 of its
// bytes, in a private bucket. Publishing uploads first and records after, so a reader is never pointed at an object that is not
// there; reading goes through a short-lived signed URL the database agreed to.

/** Rows asked from the queue at a time: the database builds each document when it is asked. */
export const EDITION_PUBLISH_BATCH_SIZE = 10
/** A run stops taking rows after this much document text: an Edge Function worker has two seconds of CPU. */
export const EDITION_PUBLISH_BYTE_BUDGET = 4 * 1024 * 1024
/** A run stops taking rows after this long, so the scheduler's next call does not overlap a slow one for long. */
export const EDITION_PUBLISH_WALL_BUDGET_MS = 40_000
/** An object no edition points at is deleted only after this long: a document is uploaded before its row is recorded. */
export const EDITION_ORPHAN_AGE_MS = 24 * 60 * 60 * 1000
export const EDITION_SWEEP_LIST_LIMIT = 20_000
/** The database refuses more hashes than this in one call. */
export const EDITION_HASH_CHUNK = 1000

const EDITION_PREFIX = 'v1/'
const EDITION_KEY = /^v1\/([0-9a-f]{64})\.json$/
const EDITION_CONTENT_TYPE = 'application/json; charset=utf-8'
// The name is the hash of the content, so an object never changes; "private" because the URL is signed for one person.
const EDITION_CACHE_CONTROL = 'private, max-age=31536000, immutable'

export const editionKey = (hash: string): string => `${EDITION_PREFIX}${hash}.json`

export interface PublishReport {
  published: number
  /** Uploaded, but the chapter was saved again meanwhile: the row stays in the queue with its new hash. */
  superseded: number
  failed: number
  /** Whether the queue was seen empty; false when the run stopped at a budget or only failing rows were left. */
  drained: boolean
}

export interface EditionUrl {
  chapterId: string
  languageId: number
  hash: string
  byteSize: number
  url: string
  expiresAt: string
}

export interface StoryEditionServiceDeps {
  db: StoryEditionDatabase
  storage: ObjectStorage
  isEditor(actor: string): Promise<boolean>
  config: Pick<MediaConfig, 'readTtlSeconds'>
  logger: Logger
  now: () => Date
}

export interface StoryEditionService {
  /** `actor` is null for the scheduler, which proved itself with the shared secret. */
  publish(actor: string | null): Promise<PublishReport>
  urls(token: string, chapterIds: readonly string[], languageId: number): Promise<{ editions: EditionUrl[] }>
  /** How many objects were deleted, or null when the bucket or the database could not be asked. */
  deleteOrphans(): Promise<number | null>
}

async function gzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const compressed = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(compressed).arrayBuffer())
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'unknown error')

export function createStoryEditionService(deps: StoryEditionServiceDeps): StoryEditionService {
  const { db, storage, logger } = deps

  async function publishOne(row: WaitingEdition): Promise<'published' | 'superseded'> {
    const bytes = new TextEncoder().encode(row.body)
    // The hash is the object's name and what the reader's device verifies: a text that does not match it is never uploaded.
    if ((await sha256Hex(bytes)) !== row.contentHash) throw new Error('the document does not match its hash')
    await storage.putObject('editions', editionKey(row.contentHash), await gzip(bytes), EDITION_CONTENT_TYPE, { contentEncoding: 'gzip', cacheControl: EDITION_CACHE_CONTROL })
    return (await db.markPublished(row.chapterId, row.languageId, row.contentHash)) ? 'published' : 'superseded'
  }

  async function publish(actor: string | null): Promise<PublishReport> {
    if (actor !== null && !(await deps.isEditor(actor))) throw new MediaError('forbidden', 'You may not do this.')
    const startedAt = deps.now().getTime()
    const report: PublishReport = { published: 0, superseded: 0, failed: 0, drained: false }
    // A row is tried once per run under each hash: a row that fails is left for the next run, a chapter saved meanwhile comes
    // back under a new hash and is tried again.
    const tried = new Set<string>()
    let bytes = 0
    for (;;) {
      const batch = await db.unpublished(EDITION_PUBLISH_BATCH_SIZE)
      if (batch.length === 0) {
        report.drained = true
        return report
      }
      const fresh = batch.filter((row) => !tried.has(`${row.chapterId}/${row.languageId}/${row.contentHash}`))
      if (fresh.length === 0) return report
      for (const row of fresh) {
        if (bytes >= EDITION_PUBLISH_BYTE_BUDGET || deps.now().getTime() - startedAt >= EDITION_PUBLISH_WALL_BUDGET_MS) return report
        tried.add(`${row.chapterId}/${row.languageId}/${row.contentHash}`)
        bytes += row.byteSize
        try {
          report[await publishOne(row)]++
        } catch (error) {
          report.failed++
          // Never the document: the log must not hold chapter text.
          logger.warn('story_editions.publish_failed', { chapterId: row.chapterId, languageId: row.languageId, contentHash: row.contentHash, message: messageOf(error) })
        }
      }
    }
  }

  async function urls(token: string, chapterIds: readonly string[], languageId: number): Promise<{ editions: EditionUrl[] }> {
    const keys = await db.keys(token, chapterIds, languageId)
    const editions: EditionUrl[] = []
    for (const key of keys) {
      const signed = await storage.presignDownload('editions', editionKey(key.hash), deps.config.readTtlSeconds)
      editions.push({ chapterId: key.chapterId, languageId: key.languageId, hash: key.hash, byteSize: key.byteSize, url: signed.url, expiresAt: signed.expiresAt.toISOString() })
    }
    return { editions }
  }

  async function deleteOrphans(): Promise<number | null> {
    try {
      const cutoff = deps.now().getTime() - EDITION_ORPHAN_AGE_MS
      const old = new Map<string, string>()
      for (const object of await storage.list('editions', EDITION_PREFIX, EDITION_SWEEP_LIST_LIMIT)) {
        const hash = EDITION_KEY.exec(object.key)?.[1]
        if (hash !== undefined && object.lastModified.getTime() <= cutoff) old.set(hash, object.key)
      }
      const hashes = [...old.keys()]
      let deleted = 0
      for (let start = 0; start < hashes.length; start += EDITION_HASH_CHUNK) {
        for (const hash of await db.unreferencedHashes(hashes.slice(start, start + EDITION_HASH_CHUNK))) {
          const key = old.get(hash)
          if (key === undefined) continue
          // A chapter can return to an earlier text: the publisher then uploads this very object again before recording it. Its
          // date is read again right before deleting, so an object uploaded since the list was taken is kept (and one without a date).
          const current = await storage.head('editions', key)
          if (current === null || current.lastModified === null || current.lastModified.getTime() > cutoff) continue
          await storage.delete('editions', key)
          deleted++
        }
      }
      return deleted
    } catch (error) {
      logger.warn('story_editions.sweep_failed', { message: messageOf(error) })
      return null
    }
  }

  return { publish, urls, deleteOrphans }
}

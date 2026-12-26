import { MediaError } from '../errors.ts'
import type { EditionKey, StoryEditionDatabase, WaitingEdition } from '../story-edition-database.ts'

// A stand-in for the edition routines of the stories domain that follows the same rules (the real ones are tested on PostgreSQL in
// supabase/tests/sql/story-editions.test.sql): a row waits while its published hash differs from its content hash, and recording a
// publication is compare-and-set.

export interface EditionRow {
  chapterId: string
  languageId: number
  body: string
  contentHash: string
  byteSize: number
  publishedHash: string | null
}

export const READER_TOKEN = 'reader-token'

export class FakeStoryEditionDatabase implements StoryEditionDatabase {
  readonly rows: EditionRow[] = []
  readonly calls: string[] = []
  /** Bearer tokens the database accepts as a signed-in reader. */
  readonly readers = new Set([READER_TOKEN])
  /** Runs after a waiting batch was read and before anything is recorded: a chapter saved in between. */
  afterUnpublished: (() => void) | null = null
  /** Runs after the unused hashes were listed and before anything is deleted: a publication in between. */
  afterUnreferenced: (() => void) | null = null
  private readonly failures: { operation: string; error: Error; times: number }[] = []

  failNext(operation: string, error: Error = new MediaError('internal', 'the database is down'), times = 1): void {
    this.failures.push({ operation, error, times })
  }

  private enter(operation: string): void {
    this.calls.push(operation)
    const failure = this.failures.find((candidate) => candidate.times > 0 && candidate.operation === operation)
    if (failure === undefined) return
    failure.times--
    throw failure.error
  }

  unpublished(limit: number): Promise<WaitingEdition[]> {
    try {
      this.enter('unpublished')
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('failed'))
    }
    const waiting = this.rows
      .filter((row) => row.publishedHash !== row.contentHash)
      .slice(0, limit)
      .map((row) => ({ chapterId: row.chapterId, languageId: row.languageId, contentHash: row.contentHash, byteSize: row.byteSize, body: row.body }))
    this.afterUnpublished?.()
    return Promise.resolve(waiting)
  }

  markPublished(chapterId: string, languageId: number, contentHash: string): Promise<boolean> {
    try {
      this.enter('markPublished')
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('failed'))
    }
    const row = this.rows.find((candidate) => candidate.chapterId === chapterId && candidate.languageId === languageId)
    if (row === undefined || row.contentHash !== contentHash) return Promise.resolve(false)
    row.publishedHash = contentHash
    return Promise.resolve(true)
  }

  keys(token: string, chapterIds: readonly string[], languageId: number): Promise<EditionKey[]> {
    try {
      this.enter('keys')
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('failed'))
    }
    if (!this.readers.has(token)) return Promise.reject(new MediaError('forbidden', 'You may not do this.', '42501'))
    const found: EditionKey[] = []
    for (const row of this.rows) {
      if (row.publishedHash === null || row.languageId !== languageId || !chapterIds.includes(row.chapterId)) continue
      found.push({ chapterId: row.chapterId, languageId: row.languageId, hash: row.publishedHash, byteSize: row.byteSize })
    }
    return Promise.resolve(found)
  }

  unreferencedHashes(hashes: readonly string[]): Promise<string[]> {
    try {
      this.enter('unreferencedHashes')
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('failed'))
    }
    const used = new Set<string>()
    for (const row of this.rows) {
      used.add(row.contentHash)
      if (row.publishedHash !== null) used.add(row.publishedHash)
    }
    const unused = hashes.filter((hash) => !used.has(hash))
    this.afterUnreferenced?.()
    return Promise.resolve(unused)
  }
}

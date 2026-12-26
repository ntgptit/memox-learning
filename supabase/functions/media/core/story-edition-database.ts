import type { RpcClient } from './database.ts'
import { fromSqlState } from './errors.ts'

// The edition routines of the stories domain (docs/product/features/stories-editions.md, section 6), as the publisher sees them.
// The queue and the record of a publication are service-role calls. The keys of a reader are asked with the reader's own token:
// the database decides from auth.uid() which chapters that person may read, so this function never decides it.

export interface WaitingEdition {
  chapterId: string
  languageId: number
  /** SHA-256 (hex) of the UTF-8 bytes of `body`. */
  contentHash: string
  byteSize: number
  /** The document exactly as PostgreSQL printed it; these bytes are what the hash names. */
  body: string
}

export interface EditionKey {
  chapterId: string
  languageId: number
  hash: string
  byteSize: number
}

export interface StoryEditionDatabase {
  unpublished(limit: number): Promise<WaitingEdition[]>
  /** Compare-and-set: false when the chapter was saved again since the batch was read. */
  markPublished(chapterId: string, languageId: number, contentHash: string): Promise<boolean>
  keys(token: string, chapterIds: readonly string[], languageId: number): Promise<EditionKey[]>
  /** Of the given hashes, the ones no edition has as its content or published hash. */
  unreferencedHashes(hashes: readonly string[]): Promise<string[]>
}

type Row = Record<string, unknown>

const rowsOf = (data: unknown): Row[] => (Array.isArray(data) ? (data as Row[]) : [])

export function createStoryEditionDatabase(service: RpcClient, asUser: (token: string) => RpcClient): StoryEditionDatabase {
  const call = async (client: RpcClient, name: string, args: Record<string, unknown>): Promise<unknown> => {
    const { data, error } = await client.rpc(name, args)
    if (error !== null) throw fromSqlState(error.code, error.message)
    return data
  }
  return {
    async unpublished(limit) {
      const data = await call(service, 'fc_stories_list_unpublished_chapter_editions', { p_limit: limit })
      return rowsOf(data).map((row) => ({
        chapterId: String(row.chapter_id),
        languageId: Number(row.language_id),
        contentHash: String(row.content_hash),
        byteSize: Number(row.byte_size),
        body: String(row.body),
      }))
    },
    async markPublished(chapterId, languageId, contentHash) {
      return (await call(service, 'fc_stories_mark_chapter_edition_published', { p_chapter_id: chapterId, p_language_id: languageId, p_content_hash: contentHash })) === true
    },
    async keys(token, chapterIds, languageId) {
      const data = await call(asUser(token), 'fc_stories_list_chapter_edition_keys', { p_chapter_ids: [...chapterIds], p_language_id: languageId })
      return rowsOf(data).map((row) => ({
        chapterId: String(row.chapter_id),
        languageId: Number(row.language_id),
        hash: String(row.published_hash),
        byteSize: Number(row.published_byte_size),
      }))
    },
    async unreferencedHashes(hashes) {
      const data = await call(service, 'fc_stories_list_unreferenced_edition_hashes', { p_hashes: [...hashes] })
      return Array.isArray(data) ? data.map(String) : []
    },
  }
}

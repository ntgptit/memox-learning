// The only thing the media logic knows about object storage. R2 is one implementation (r2-storage.ts); business rules never
// import it, so a test double or another provider can stand in.

/**
 * "draft" is private; "public" is served by a custom domain and CDN; "editions" is private and holds the reading documents of
 * stories, one object per document named by its SHA-256 (docs/product/features/stories-editions.md ED14, ED16).
 */
export type Bucket = 'draft' | 'public' | 'editions'

export interface ObjectInfo {
  size: number
  contentType: string | null
  etag: string | null
  lastModified: Date | null
}

export interface ListedObject {
  key: string
  size: number
  lastModified: Date
}

export interface CopyOptions {
  /** Set by the server, never taken from the source object. */
  contentType: string
  cacheControl: string
}

/** Headers stored with an object the function writes itself; each one given is signed and sent. */
export interface PutOptions {
  contentEncoding?: string
  cacheControl?: string
}

/** A URL the browser may use once, with the headers it must send with it. */
export interface PresignedRequest {
  url: string
  headers: Record<string, string>
  expiresAt: Date
}

export interface ObjectStorage {
  presignUpload(bucket: Bucket, key: string, contentType: string, expiresSeconds: number): Promise<PresignedRequest>
  presignDownload(bucket: Bucket, key: string, expiresSeconds: number): Promise<PresignedRequest>
  /** Null when the object does not exist. */
  head(bucket: Bucket, key: string): Promise<ObjectInfo | null>
  /** Bytes start..end (inclusive) of an object; fewer when it is shorter. */
  readRange(bucket: Bucket, key: string, start: number, end: number): Promise<Uint8Array>
  copy(fromBucket: Bucket, fromKey: string, toBucket: Bucket, toKey: string, options: CopyOptions): Promise<void>
  /** Writes bytes the function itself holds (an imported profile picture, a story edition) with the given type. */
  putObject(bucket: Bucket, key: string, bytes: Uint8Array<ArrayBuffer>, contentType: string, options?: PutOptions): Promise<void>
  /** Deleting an object that is not there succeeds, so a repeat is harmless. */
  delete(bucket: Bucket, key: string): Promise<void>
  /** Up to `limit` objects under a prefix. */
  list(bucket: Bucket, prefix: string, limit: number): Promise<ListedObject[]>
  /** Where the CDN serves a key of the public bucket. */
  publicUrl(key: string): string
}

/** A storage call that failed. `retryable` is true for an outage or throttling, false for a refusal. */
export class StorageError extends Error {
  readonly status: number
  readonly retryable: boolean

  constructor(message: string, status: number, retryable: boolean) {
    super(message)
    this.name = 'StorageError'
    this.status = status
    this.retryable = retryable
  }
}

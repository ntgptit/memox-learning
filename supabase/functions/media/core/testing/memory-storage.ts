import { StorageError, type Bucket, type CopyOptions, type ListedObject, type ObjectInfo, type ObjectStorage, type PresignedRequest, type PutOptions } from '../storage.ts'

export interface StoredBlob {
  bytes: Uint8Array
  contentType: string
  cacheControl: string | null
  contentEncoding: string | null
  lastModified: Date
}

interface Failure {
  operation: string
  bucket: Bucket | undefined
  key: string | undefined
  error: Error
  times: number
}

/** An object store in memory, with failures that can be scripted per operation (and bucket, and key). */
export class MemoryStorage implements ObjectStorage {
  readonly blobs = new Map<string, StoredBlob>()
  readonly presigned: { operation: 'upload' | 'download'; bucket: Bucket; key: string; contentType?: string; expiresSeconds: number }[] = []
  private readonly failures: Failure[] = []
  private readonly now: () => Date

  constructor(now: () => Date = () => new Date()) {
    this.now = now
  }

  private id(bucket: Bucket, key: string): string {
    return `${bucket}/${key}`
  }

  /** Makes the next `times` matching calls throw `error`. */
  failNext(operation: string, error: Error = new StorageError('R2 is down', 503, true), match: { bucket?: Bucket; key?: string } = {}, times = 1): void {
    this.failures.push({ operation, bucket: match.bucket, key: match.key, error, times })
  }

  private maybeFail(operation: string, bucket: Bucket, key: string): void {
    const failure = this.failures.find((candidate) => candidate.times > 0 && candidate.operation === operation && (candidate.bucket === undefined || candidate.bucket === bucket) && (candidate.key === undefined || candidate.key === key))
    if (failure === undefined) return
    failure.times--
    throw failure.error
  }

  put(bucket: Bucket, key: string, bytes: Uint8Array | string, options: { contentType: string; lastModified?: Date; cacheControl?: string | null; contentEncoding?: string | null }): void {
    const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes
    this.blobs.set(this.id(bucket, key), { bytes: data, contentType: options.contentType, cacheControl: options.cacheControl ?? null, contentEncoding: options.contentEncoding ?? null, lastModified: options.lastModified ?? this.now() })
  }

  putObject(bucket: Bucket, key: string, bytes: Uint8Array<ArrayBuffer>, contentType: string, options: PutOptions = {}): Promise<void> {
    try {
      this.maybeFail('putObject', bucket, key)
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('put failed'))
    }
    this.put(bucket, key, bytes, { contentType, cacheControl: options.cacheControl ?? null, contentEncoding: options.contentEncoding ?? null })
    return Promise.resolve()
  }

  has(bucket: Bucket, key: string): boolean {
    return this.blobs.has(this.id(bucket, key))
  }

  get(bucket: Bucket, key: string): StoredBlob | undefined {
    return this.blobs.get(this.id(bucket, key))
  }

  keys(bucket: Bucket): string[] {
    return [...this.blobs.keys()].filter((id) => id.startsWith(`${bucket}/`)).map((id) => id.slice(bucket.length + 1))
  }

  presignUpload(bucket: Bucket, key: string, contentType: string, expiresSeconds: number): Promise<PresignedRequest> {
    this.maybeFail('presignUpload', bucket, key)
    this.presigned.push({ operation: 'upload', bucket, key, contentType, expiresSeconds })
    return Promise.resolve({ url: `https://r2.test/${bucket}/${key}?upload`, headers: { 'Content-Type': contentType }, expiresAt: new Date(this.now().getTime() + expiresSeconds * 1000) })
  }

  presignDownload(bucket: Bucket, key: string, expiresSeconds: number): Promise<PresignedRequest> {
    this.maybeFail('presignDownload', bucket, key)
    this.presigned.push({ operation: 'download', bucket, key, expiresSeconds })
    return Promise.resolve({ url: `https://r2.test/${bucket}/${key}?download`, headers: {}, expiresAt: new Date(this.now().getTime() + expiresSeconds * 1000) })
  }

  head(bucket: Bucket, key: string): Promise<ObjectInfo | null> {
    this.maybeFail('head', bucket, key)
    const blob = this.get(bucket, key)
    if (blob === undefined) return Promise.resolve(null)
    return Promise.resolve({ size: blob.bytes.length, contentType: blob.contentType, etag: '"etag"', lastModified: blob.lastModified })
  }

  readRange(bucket: Bucket, key: string, start: number, end: number): Promise<Uint8Array> {
    this.maybeFail('readRange', bucket, key)
    const blob = this.get(bucket, key)
    if (blob === undefined) return Promise.reject(new StorageError('no such object', 404, false))
    return Promise.resolve(blob.bytes.slice(start, end + 1))
  }

  copy(fromBucket: Bucket, fromKey: string, toBucket: Bucket, toKey: string, options: CopyOptions): Promise<void> {
    this.maybeFail('copy', toBucket, toKey)
    const source = this.get(fromBucket, fromKey)
    if (source === undefined) return Promise.reject(new StorageError('no such object', 404, false))
    this.put(toBucket, toKey, source.bytes, { contentType: options.contentType, cacheControl: options.cacheControl, lastModified: this.now() })
    return Promise.resolve()
  }

  delete(bucket: Bucket, key: string): Promise<void> {
    this.maybeFail('delete', bucket, key)
    this.blobs.delete(this.id(bucket, key))
    return Promise.resolve()
  }

  list(bucket: Bucket, prefix: string, limit: number): Promise<ListedObject[]> {
    this.maybeFail('list', bucket, prefix)
    const listed = this.keys(bucket)
      .filter((key) => key.startsWith(prefix))
      .map((key) => ({ key, size: this.get(bucket, key)?.bytes.length ?? 0, lastModified: this.get(bucket, key)?.lastModified ?? this.now() }))
    return Promise.resolve(listed.slice(0, limit))
  }

  publicUrl(key: string): string {
    return `https://media.test/${key}`
  }
}
